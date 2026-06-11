import React, { useState } from 'react';
import { Mail, X, Send } from 'lucide-react';
import { useJarvis } from '../../context/JarvisContext.jsx';

const MOCK_EMAILS = [
  { id: 1, sender: 'Tony Stark', email: 'tony@stark.com',       subject: 'Arc Reactor Update v3.0',    time: '09:14', read: false, body: 'The new reactor is operational. Power output increased by 40%. Run diagnostics.' },
  { id: 2, sender: 'Nick Fury',  email: 'fury@shield.gov',      subject: '[CLASSIFIED] Avengers Alert', time: '08:42', read: false, body: 'We have a situation. Assemble immediately at HQ.' },
  { id: 3, sender: 'Pepper Potts', email: 'pepper@stark.com',   subject: 'Board meeting at 14:00',      time: '07:55', read: true,  body: 'Reminder: Board meeting today at 14:00. Please prepare quarterly report.' },
  { id: 4, sender: 'Bruce Banner', email: 'bruce@avengers.org', subject: 'Lab results attached',        time: 'Ayer',  read: true,  body: 'The gamma readings are within acceptable parameters. See attached results.' },
  { id: 5, sender: 'S.H.I.E.L.D', email: 'ops@shield.gov',     subject: 'Security briefing 08:00',     time: 'Ayer',  read: true,  body: 'Daily security briefing. No new threats detected in sector 7.' },
];

const Avatar = ({ name }) => {
  const initials = name.split(' ').map(w => w[0]).slice(0, 2).join('').toUpperCase();
  const hue = name.charCodeAt(0) * 37 % 360;
  return (
    <div style={{
      width: '32px', height: '32px', borderRadius: '50%', flexShrink: 0,
      background: `hsl(${hue}, 70%, 35%)`,
      border: '1px solid rgba(0,255,255,0.3)',
      display: 'flex', alignItems: 'center', justifyContent: 'center',
      fontSize: '11px', fontWeight: 700, color: '#fff',
      fontFamily: 'Orbitron, sans-serif',
    }}>
      {initials}
    </div>
  );
};

const EmailPanel = () => {
  const { emails: ctxEmails } = useJarvis();
  const emails = (ctxEmails && ctxEmails.length > 0) ? ctxEmails : MOCK_EMAILS;
  const [selected, setSelected] = useState(null);
  const [newMsg, setNewMsg] = useState(false);
  const [draft, setDraft] = useState({ to: '', subject: '', body: '' });

  const unread = emails.filter(e => !e.read).length;

  const handleSend = () => {
    setNewMsg(false);
    setDraft({ to: '', subject: '', body: '' });
  };

  return (
    <div className="hud-panel" style={{
      border: '1px solid rgba(0,255,255,0.3)',
      background: 'rgba(0,10,26,0.85)',
      borderRadius: '4px',
      padding: '10px',
      height: '100%',
      display: 'flex',
      flexDirection: 'column',
      position: 'relative',
      overflow: 'hidden',
    }}>
      {/* Corner brackets */}
      {[['top','left'],['top','right'],['bottom','left'],['bottom','right']].map(([v,h]) => (
        <div key={`${v}${h}`} style={{
          position: 'absolute', [v]: 0, [h]: 0, width: '10px', height: '10px',
          [`border${v.charAt(0).toUpperCase()+v.slice(1)}`]: '2px solid #00ffff',
          [`border${h.charAt(0).toUpperCase()+h.slice(1)}`]: '2px solid #00ffff',
        }} />
      ))}

      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '8px', marginBottom: '8px' }}>
        <Mail size={14} color="#00ffff" />
        <span style={{ fontSize: '11px', fontWeight: 700, letterSpacing: '3px', color: '#00ffff',
          fontFamily: 'Orbitron, sans-serif', flex: 1 }}>COMUNICACIONES</span>
        {unread > 0 && (
          <span style={{
            background: '#ff3333', color: '#fff', borderRadius: '50%',
            width: '18px', height: '18px', display: 'flex', alignItems: 'center',
            justifyContent: 'center', fontSize: '10px', fontWeight: 700,
          }}>{unread}</span>
        )}
      </div>

      {/* Email list */}
      <div style={{ flex: 1, overflowY: 'auto', marginBottom: '8px' }}>
        {emails.map(email => (
          <div
            key={email.id}
            onClick={() => setSelected(selected?.id === email.id ? null : email)}
            style={{
              display: 'flex', gap: '8px', alignItems: 'flex-start',
              padding: '6px 4px', cursor: 'pointer',
              borderBottom: '1px solid rgba(0,255,255,0.1)',
              borderLeft: email.read ? 'none' : '2px solid #00ffff',
              paddingLeft: email.read ? '4px' : '6px',
              background: selected?.id === email.id ? 'rgba(0,255,255,0.08)' : 'transparent',
              transition: 'background 0.2s',
            }}
            onMouseEnter={e => { if (selected?.id !== email.id) e.currentTarget.style.background = 'rgba(0,255,255,0.04)'; }}
            onMouseLeave={e => { if (selected?.id !== email.id) e.currentTarget.style.background = 'transparent'; }}
          >
            <Avatar name={email.sender} />
            <div style={{ flex: 1, minWidth: 0 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between' }}>
                <span style={{ fontSize: '10px', fontWeight: email.read ? 400 : 700,
                  color: email.read ? '#00ffff80' : '#00ffff', fontFamily: 'Orbitron, sans-serif',
                  overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '120px' }}>
                  {email.sender}
                </span>
                <span style={{ fontSize: '9px', color: '#00ffff50' }}>{email.time}</span>
              </div>
              <div style={{ fontSize: '10px', color: email.read ? '#ffffff60' : '#ffffff90',
                overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
                {email.subject}
              </div>
              {selected?.id === email.id && (
                <div style={{ marginTop: '6px', fontSize: '10px', color: '#aaddff',
                  lineHeight: '1.5', borderTop: '1px solid rgba(0,255,255,0.2)', paddingTop: '6px' }}>
                  {email.body}
                </div>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* New message modal */}
      {newMsg && (
        <div style={{
          position: 'absolute', inset: 0, background: 'rgba(0,10,26,0.97)',
          padding: '10px', display: 'flex', flexDirection: 'column', gap: '6px', zIndex: 10,
          border: '1px solid rgba(0,255,255,0.5)',
        }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '4px' }}>
            <span style={{ fontSize: '11px', color: '#00ffff', fontFamily: 'Orbitron, sans-serif', letterSpacing: '2px' }}>NEW MESSAGE</span>
            <button onClick={() => setNewMsg(false)} style={{ background: 'none', border: 'none', cursor: 'pointer', color: '#ff4444' }}>
              <X size={14} />
            </button>
          </div>
          {['to','subject'].map(field => (
            <input key={field} placeholder={field.toUpperCase()} value={draft[field]}
              onChange={e => setDraft(d => ({ ...d, [field]: e.target.value }))}
              style={{ background: '#001122', border: '1px solid rgba(0,255,255,0.3)', color: '#00ffff',
                padding: '4px 8px', fontSize: '11px', fontFamily: 'Orbitron, sans-serif',
                outline: 'none', borderRadius: '2px' }} />
          ))}
          <textarea placeholder="MESSAGE..." value={draft.body}
            onChange={e => setDraft(d => ({ ...d, body: e.target.value }))}
            style={{ flex: 1, background: '#001122', border: '1px solid rgba(0,255,255,0.3)',
              color: '#aaddff', padding: '6px 8px', fontSize: '11px', resize: 'none',
              outline: 'none', borderRadius: '2px', fontFamily: 'monospace' }} />
          <button onClick={handleSend} style={{
            background: 'rgba(0,255,255,0.1)', border: '1px solid #00ffff', color: '#00ffff',
            padding: '6px', cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center',
            gap: '6px', fontSize: '11px', fontFamily: 'Orbitron, sans-serif', letterSpacing: '2px',
            borderRadius: '2px',
          }}>
            <Send size={12} /> TRANSMIT
          </button>
        </div>
      )}

      {/* New message button */}
      {!newMsg && (
        <button onClick={() => setNewMsg(true)} style={{
          background: 'rgba(0,255,255,0.1)', border: '1px solid rgba(0,255,255,0.4)',
          color: '#00ffff', padding: '6px', cursor: 'pointer', width: '100%',
          fontSize: '10px', fontFamily: 'Orbitron, sans-serif', letterSpacing: '2px',
          borderRadius: '2px', display: 'flex', alignItems: 'center', justifyContent: 'center', gap: '6px',
        }}>
          <Mail size={11} /> NEW MESSAGE
        </button>
      )}
    </div>
  );
};

export default EmailPanel;
