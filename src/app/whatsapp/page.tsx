'use client';
import { useEffect, useRef, useState } from 'react';
import Sidebar from '@/components/Sidebar';

interface Message {
  id: string;
  clientMsgId?: string;
  from: string;
  fromMe: boolean;
  body: string;
  timestamp: number;
  type: string;
  quotedMsg?: any;
}

export default function WhatsAppPage() {
  const [messages, setMessages] = useState<Message[]>([]);
  const [status, setStatus] = useState<any>({ status: 'checking' });
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [quotedMsg, setQuotedMsg] = useState<Message | null>(null);
  const bottomRef = useRef<HTMLDivElement>(null);
  const pollRef = useRef<ReturnType<typeof setInterval> | null>(null);
  const lastMsgCount = useRef(0);

  // Ask for Range state
  const [rangesModalOpen, setRangesModalOpen] = useState(false);
  const [allRanges, setAllRanges] = useState<string[]>([]);
  const [selectedRanges, setSelectedRanges] = useState<string[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [provideNumbers, setProvideNumbers] = useState(false);
  const [loadingRanges, setLoadingRanges] = useState(false);
  const [errorRanges, setErrorRanges] = useState('');

  const fetchStatus = async () => {
    try {
      const r = await fetch('/api/whatsapp/status');
      const d = await r.json();
      setStatus(d);
    } catch { setStatus({ status: 'bridge_offline' }); }
  };

  const fetchMessages = async () => {
    try {
      const r = await fetch('/api/whatsapp/messages');
      const d = await r.json();
      const msgs: Message[] = d.messages ?? d ?? [];
      if (msgs.length !== lastMsgCount.current) {
        setMessages(msgs);
        lastMsgCount.current = msgs.length;
        setTimeout(() => bottomRef.current?.scrollIntoView({ behavior: 'smooth' }), 100);
      }
    } catch {}
  };

  useEffect(() => {
    fetchStatus();
    fetchMessages();
    // Poll every 2 seconds while on this page
    pollRef.current = setInterval(() => {
      fetchStatus();
      fetchMessages();
    }, 2000);
    return () => { if (pollRef.current) clearInterval(pollRef.current); };
  }, []);

  const sendMessage = async () => {
    if (!input.trim() || sending) return;
    setSending(true);
    const clientMsgId = `local_${Date.now()}`;
    const payload: any = { body: input.trim(), clientMsgId };
    if (quotedMsg) payload.quotedId = quotedMsg.id;
    setInput('');
    setQuotedMsg(null);
    try {
      const r = await fetch('/api/whatsapp/send', {
        method: 'POST', headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        setTimeout(fetchMessages, 500);
      }
    } catch {}
    setSending(false);
  };

  const openRangesModal = async () => {
    setRangesModalOpen(true);
    setLoadingRanges(true);
    setErrorRanges('');
    try {
      const r = await fetch('/api/ims/ranges?all=true');
      const d = await r.json();
      if (d.success) {
        setAllRanges(d.ranges ?? []);
      } else {
        setErrorRanges(d.error || 'Failed to load ranges');
      }
    } catch (e: any) {
      setErrorRanges(e.message || 'Error fetching ranges');
    }
    setLoadingRanges(false);
  };

  const toggleRangeSelection = (range: string) => {
    setSelectedRanges(prev =>
      prev.includes(range) ? prev.filter(r => r !== range) : [...prev, range]
    );
  };

  const sendSelectedRanges = async () => {
    if (selectedRanges.length === 0 || sending) return;
    setSending(true);
    const rangesStr = selectedRanges.join('\n');
    const body = provideNumbers ? `تزويد ارقام:\n\n${rangesStr}` : rangesStr;
    
    const clientMsgId = `local_${Date.now()}`;
    const payload: any = { body, clientMsgId };
    if (quotedMsg) payload.quotedId = quotedMsg.id;

    // Reset local range state
    setRangesModalOpen(false);
    setSelectedRanges([]);
    setProvideNumbers(false);
    setQuotedMsg(null);

    try {
      const r = await fetch('/api/whatsapp/send', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      if (r.ok) {
        setTimeout(fetchMessages, 500);
      }
    } catch {}
    setSending(false);
  };

  const formatTime = (ts: number) => new Date(ts * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' });
  const statusColor = status.status === 'connected' ? 'var(--success)' : status.status === 'qr' ? 'var(--warning)' : 'var(--danger)';
  const statusText = status.status === 'connected' ? '✅ Connected' : status.status === 'qr' ? '⏳ Scan QR Code' : status.status === 'bridge_offline' ? '❌ Bridge Offline' : '🔄 Connecting…';

  const filteredRanges = allRanges.filter(r => r.toLowerCase().includes(searchQuery.toLowerCase()));

  return (
    <div style={{ display: 'flex', width: '100%' }}>
      <Sidebar />
      <div className="main">
        <div className="topbar">
          <div className="topbar-title">
            <h2>💬 WhatsApp Chat</h2>
            <p>{status.group ? `Group: ${status.group}` : 'Group messaging via WhatsApp bridge'}</p>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
            <span style={{ fontSize: 12, color: statusColor, fontWeight: 600 }}>{statusText}</span>
          </div>
        </div>

        <div className="content" style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 80px)', padding: 0 }}>
          {/* QR Code display */}
          {status.qr && (
            <div style={{ padding: 20, background: 'var(--card)', borderBottom: '1px solid var(--border)', textAlign: 'center' }}>
              <p style={{ marginBottom: 12, color: 'var(--warning)', fontWeight: 600 }}>📱 Scan this QR code with WhatsApp to connect</p>
              <img src={status.qr} alt="QR Code" style={{ width: 200, height: 200, border: '4px solid white', borderRadius: 8 }} />
            </div>
          )}

          {/* Messages area */}
          <div style={{ flex: 1, overflowY: 'auto', padding: '16px 20px', display: 'flex', flexDirection: 'column', gap: 8 }}>
            {messages.length === 0 && (
              <div style={{ textAlign: 'center', color: 'var(--muted)', marginTop: 60 }}>
                <div style={{ fontSize: 40, marginBottom: 12 }}>💬</div>
                <p>{status.status === 'connected' ? 'No messages yet. Start the conversation!' : 'Connecting to WhatsApp bridge…'}</p>
              </div>
            )}
            {messages.map((msg, i) => (
              <div key={msg.id ?? i} style={{ display: 'flex', justifyContent: msg.fromMe ? 'flex-end' : 'flex-start' }}>
                <div style={{
                  maxWidth: '70%', padding: '10px 14px',
                  background: msg.fromMe ? 'var(--primary)' : 'var(--card)',
                  border: msg.fromMe ? 'none' : '1px solid var(--border)',
                  borderRadius: msg.fromMe ? '14px 14px 4px 14px' : '14px 14px 14px 4px',
                  cursor: 'pointer',
                }} onClick={() => setQuotedMsg(msg)}>
                  {!msg.fromMe && (
                    <div style={{ fontSize: 11, fontWeight: 600, color: 'var(--accent)', marginBottom: 4 }}>{msg.from}</div>
                  )}
                  {msg.quotedMsg && (
                    <div style={{ background: 'rgba(255,255,255,0.1)', borderLeft: '3px solid var(--accent)', padding: '6px 10px', borderRadius: 6, marginBottom: 8, fontSize: 12, opacity: 0.8 }}>
                      {msg.quotedMsg.body ?? '…'}
                    </div>
                  )}
                  <div style={{ fontSize: 14, lineHeight: 1.5, whiteSpace: 'pre-wrap' }}>{msg.body}</div>
                  <div style={{ fontSize: 11, opacity: 0.6, textAlign: 'right', marginTop: 4 }}>{formatTime(msg.timestamp)}</div>
                </div>
              </div>
            ))}
            <div ref={bottomRef} />
          </div>

          {/* Quote preview */}
          {quotedMsg && (
            <div style={{ padding: '8px 20px', background: 'var(--card)', borderTop: '1px solid var(--border)', display: 'flex', alignItems: 'center', gap: 10 }}>
              <div style={{ flex: 1, borderLeft: '3px solid var(--primary)', paddingLeft: 10, fontSize: 12, color: 'var(--muted)' }}>
                Replying to: {quotedMsg.body?.slice(0, 60)}…
              </div>
              <button onClick={() => setQuotedMsg(null)} style={{ background: 'none', border: 'none', color: 'var(--danger)', cursor: 'pointer', fontSize: 18 }}>✕</button>
            </div>
          )}

          {/* Input area */}
          <div style={{ padding: '12px 20px', background: 'var(--surface)', borderTop: '1px solid var(--border)', display: 'flex', gap: 10, alignItems: 'center' }}>
            <button
              className="btn btn-ghost"
              onClick={openRangesModal}
              style={{ height: 44, paddingInline: 16, display: 'flex', alignItems: 'center', gap: 6, whiteSpace: 'nowrap' }}
            >
              🎯 Ask for Range
            </button>
            <textarea
              value={input}
              onChange={e => setInput(e.target.value)}
              onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); sendMessage(); } }}
              placeholder="Type a message… (Enter to send, Shift+Enter for new line)"
              style={{
                flex: 1, background: 'var(--card)', border: '1px solid var(--border)',
                borderRadius: 10, padding: '10px 14px', color: 'var(--text)', fontSize: 14,
                resize: 'none', fontFamily: 'inherit', minHeight: 44, maxHeight: 120,
              }}
              rows={1}
            />
            <button
              className="btn btn-primary"
              onClick={sendMessage}
              disabled={sending || !input.trim()}
              style={{ height: 44, paddingInline: 20 }}
            >
              {sending ? <span className="spinner" style={{ width: 16, height: 16 }} /> : '➤ Send'}
            </button>
          </div>
        </div>
      </div>

      {/* Ranges Selection Modal */}
      {rangesModalOpen && (
        <div className="modal-overlay" onClick={e => { if (e.target === e.currentTarget) setRangesModalOpen(false); }}>
          <div className="modal" style={{ maxWidth: 600, width: '95%', maxHeight: '85vh', display: 'flex', flexDirection: 'column' }}>
            <div className="modal-header">
              <h3>🎯 Select SMS Ranges</h3>
              <button className="modal-close" onClick={() => setRangesModalOpen(false)}>×</button>
            </div>
            
            <p style={{ fontSize: 13, color: 'var(--muted)', marginBottom: 16 }}>Search and choose one or more ranges to send as a formatted list to the chat.</p>
            
            {/* Search */}
            <div style={{ marginBottom: 16 }}>
              <input
                className="form-input"
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                placeholder="🔍 Search ranges..."
              />
            </div>

            {/* List container */}
            <div style={{
              flex: 1, overflowY: 'auto', background: 'var(--card2)', border: '1px solid var(--border)',
              borderRadius: 8, padding: 12, display: 'flex', flexDirection: 'column', gap: 8,
              minHeight: 250, maxHeight: '40vh'
            }}>
              {loadingRanges ? (
                <div style={{ display: 'flex', justifyContent: 'center', alignItems: 'center', flex: 1 }}>
                  <div className="spinner" />
                </div>
              ) : errorRanges ? (
                <div style={{ color: 'var(--danger)', padding: 20, textAlign: 'center' }}>
                  {errorRanges}
                </div>
              ) : filteredRanges.length === 0 ? (
                <div style={{ color: 'var(--muted)', padding: 20, textAlign: 'center' }}>
                  No ranges found
                </div>
              ) : (
                filteredRanges.map(range => {
                  const isSelected = selectedRanges.includes(range);
                  return (
                    <div
                      key={range}
                      onClick={() => toggleRangeSelection(range)}
                      style={{
                        display: 'flex', alignItems: 'center', gap: 12, padding: '10px 14px',
                        background: isSelected ? 'rgba(99, 120, 255, 0.1)' : 'var(--card)',
                        border: isSelected ? '1px solid var(--primary)' : '1px solid var(--border)',
                        borderRadius: 8, cursor: 'pointer', transition: 'all 0.15s'
                      }}
                    >
                      <input
                        type="checkbox"
                        checked={isSelected}
                        onChange={() => {}}
                        style={{ width: 18, height: 18, accentColor: 'var(--primary)', cursor: 'pointer' }}
                      />
                      <span style={{ fontSize: 14, fontWeight: 500, userSelect: 'none' }}>{range}</span>
                    </div>
                  );
                })
              )}
            </div>

            {/* Footer / Send controls */}
            <div style={{ display: 'flex', flexDirection: 'column', gap: 12, marginTop: 16, paddingTop: 16, borderTop: '1px solid var(--border)' }}>
              <label style={{ display: 'inline-flex', alignItems: 'center', gap: 8, cursor: 'pointer', userSelect: 'none', fontSize: 14 }}>
                <input
                  type="checkbox"
                  checked={provideNumbers}
                  onChange={e => setProvideNumbers(e.target.checked)}
                  style={{ width: 18, height: 18, accentColor: 'var(--primary)', cursor: 'pointer' }}
                />
                <span style={{ fontWeight: 500 }}>تزويد ارقام</span>
              </label>

              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span style={{ fontSize: 14, color: 'var(--muted)', fontWeight: 500 }}>
                  {selectedRanges.length} selected
                </span>
                <div style={{ display: 'flex', gap: 8 }}>
                  <button className="btn btn-ghost" onClick={() => setRangesModalOpen(false)}>Cancel</button>
                  <button
                    className="btn btn-primary"
                    onClick={sendSelectedRanges}
                    disabled={selectedRanges.length === 0 || sending}
                  >
                    {sending ? <span className="spinner" style={{ width: 16, height: 16 }} /> : 'Send to Chat'}
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
