import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { askAI, PROVIDERS } from '../api/ai.js';
import { clearLocalDb } from '../api/mockApi.js';
import { clearFiles } from '../api/files.js';
import { fetchCustom } from '../api/live.js';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { Icon, PageHead } from '../components/ui.jsx';

function Result({ r }) {
  if (!r) return null;
  return <div className={r.ok ? 'okbox' : 'error'}>{r.msg}</div>;
}

export default function Settings() {
  const { user, logout } = useAuth();
  const { settings, update } = useSettings();
  const navigate = useNavigate();
  const { ai, live } = settings;
  const [aiTest, setAiTest] = useState(null);
  const [liveTest, setLiveTest] = useState(null);
  const [busy, setBusy] = useState('');
  const [showKey, setShowKey] = useState(false);

  const testAi = async () => {
    setBusy('ai');
    setAiTest(null);
    try {
      const r = await askAI({ history: [{ from: 'user', text: 'Reply with one short friendly sentence confirming you are connected.' }], context: '', cfg: ai });
      setAiTest({ ok: true, msg: `Connected. Reply: "${r.text.slice(0, 120)}"` });
    } catch (e) {
      setAiTest({ ok: false, msg: e.message });
    }
    setBusy('');
  };

  const testLive = async () => {
    setBusy('live');
    setLiveTest(null);
    try {
      const s = await fetchCustom(live);
      setLiveTest({ ok: true, msg: `Received: heart rate ${s.hr ?? '–'}, SpO₂ ${s.spo2 ?? '–'}, temp ${s.temp ?? '–'}` });
    } catch (e) {
      setLiveTest({ ok: false, msg: `${e.message} (If this says "Failed to fetch", the API probably blocks browser requests via CORS.)` });
    }
    setBusy('');
  };

  const wipe = async () => {
    if (!confirm('Delete ALL data stored in this browser (account, records, files, settings)?')) return;
    clearLocalDb();
    await clearFiles().catch(() => {});
    localStorage.removeItem('medai_settings');
    logout();
    navigate('/');
    location.reload();
  };

  return (
    <>
      <PageHead title="Settings" sub="Connect your AI and data sources." />

      <div className="card setting">
        <div className="row tight"><span className="ai-orb"><Icon name="spark" size={16} /></span><h3>AI assistant</h3></div>
        <div className="modes">
          {[
            ['local', 'Built-in demo', 'Offline rule engine. No key needed.'],
            ['direct', 'My API key', 'Claude, OpenAI or Gemini. Key stays in this browser.'],
            ['proxy', 'Built-in AI (default)', 'Works for everyone. Key is kept on the server.'],
          ].map(([v, t, d]) => (
            <button key={v} className={`mode ${ai.mode === v ? 'active' : ''}`} onClick={() => { update('ai', { mode: v }); setAiTest(null); }}>
              <b>{t}</b><span className="tiny muted">{d}</span>
            </button>
          ))}
        </div>

        {ai.mode === 'direct' && (
          <div className="fields">
            <label>Provider
              <select value={ai.provider} onChange={(e) => update('ai', { provider: e.target.value, model: '' })}>
                {Object.entries(PROVIDERS).map(([k, p]) => <option key={k} value={k}>{p.label}</option>)}
              </select>
            </label>
            <label>Model (optional)<input value={ai.model} onChange={(e) => update('ai', { model: e.target.value })} placeholder={PROVIDERS[ai.provider].model} /></label>
            <label className="full">API key
              <div className="pwd">
                <input type={showKey ? 'text' : 'password'} autoComplete="off" value={ai.apiKey} onChange={(e) => update('ai', { apiKey: e.target.value })} placeholder="Paste your key" />
                <button type="button" className="linkbtn" onClick={() => setShowKey(!showKey)}>{showKey ? 'Hide' : 'Show'}</button>
              </div>
            </label>
            <p className="tiny muted full">The key is saved only in this browser and sent only to the provider. On a shared computer, use the secure proxy instead.</p>
          </div>
        )}
        {ai.mode === 'proxy' && <p className="tiny muted">The site owner's key (<code>GEMINI_API_KEY</code> or <code>ANTHROPIC_API_KEY</code> in Netlify environment variables) is used on the server, so visitors need no key. Press Test connection to check it.</p>}
        {ai.mode !== 'local' && <div className="row"><button className="btn primary sm" onClick={testAi} disabled={busy === 'ai'}>{busy === 'ai' ? 'Testing…' : 'Test connection'}</button></div>}
        <Result r={aiTest} />
      </div>

      {user.role === 'patient' && (
        <div className="card setting">
          <div className="row tight"><span className="ai-orb alt"><Icon name="pulse" size={16} /></span><h3>Real-time data API</h3></div>
          <p className="tiny muted">Connect any device cloud or your own backend. The Live page polls this URL and reads <code>heartRate</code>, <code>spo2</code> and <code>temperature</code> from the JSON (also accepts hr, bpm, pulse, temp).</p>
          <div className="fields">
            <label className="full">Endpoint URL<input type="url" value={live.url} onChange={(e) => update('live', { url: e.target.value })} placeholder="https://api.example.com/v1/vitals/latest" /></label>
            <label>Header name<input value={live.header} onChange={(e) => update('live', { header: e.target.value })} placeholder="Authorization" /></label>
            <label>Key format
              <select value={live.scheme} onChange={(e) => update('live', { scheme: e.target.value })}>
                <option value="bearer">Bearer token</option>
                <option value="none">Raw key (e.g. x-api-key)</option>
              </select>
            </label>
            <label>API key<input type="password" autoComplete="off" value={live.apiKey} onChange={(e) => update('live', { apiKey: e.target.value })} /></label>
            <label>Poll every (sec)<input type="number" min="2" value={live.interval} onChange={(e) => update('live', { interval: e.target.value })} /></label>
          </div>
          <div className="row"><button className="btn primary sm" onClick={testLive} disabled={busy === 'live' || !live.url}>{busy === 'live' ? 'Testing…' : 'Test endpoint'}</button></div>
          <Result r={liveTest} />
        </div>
      )}

      <div className="card setting">
        <h3>Account and storage</h3>
        <p className="muted">{user.name} · {user.email} · {user.role}</p>
        <p className="tiny muted">Your account, records and settings are stored temporarily in this browser (localStorage and IndexedDB). Clearing site data or switching browsers removes them.</p>
        <div className="row">
          <button className="btn ghost" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={18} /> Log out</button>
          <button className="btn danger" onClick={wipe}><Icon name="trash" size={18} /> Delete all local data</button>
        </div>
      </div>
    </>
  );
}
