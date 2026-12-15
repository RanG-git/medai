import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/mockApi.js';
import { askAI, PROVIDERS } from '../api/ai.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { Icon, fmtNext } from '../components/ui.jsx';

const GREETING = "Hi, I'm MedAI. Tell me what you're feeling, how long it has been going on, and anything that makes it better or worse.";
const SUGGESTIONS = ['I have a headache and feel dizzy', 'Fever, cough and body ache since 2 days', 'Itchy skin rash on my arms', 'Stomach pain with nausea'];
const URG = { low: 'Low urgency', medium: 'See a doctor soon', high: 'High urgency', emergency: 'Emergency' };

function Rich({ text }) {
  const inline = (s) => s.split(/\*\*(.+?)\*\*/g).map((p, i) => (i % 2 ? <b key={i}>{p}</b> : p));
  const lines = text.split('\n');
  const out = [];
  let list = [];
  const flush = () => {
    if (list.length) out.push(<ul key={out.length}>{list.map((l, i) => <li key={i}>{inline(l)}</li>)}</ul>);
    list = [];
  };
  lines.forEach((ln) => {
    const m = ln.match(/^\s*[-•*]\s+(.*)/);
    if (m) list.push(m[1]);
    else {
      flush();
      if (ln.trim()) out.push(<p key={out.length}>{inline(ln)}</p>);
    }
  });
  flush();
  return <>{out}</>;
}

export default function Assistant() {
  const { settings } = useSettings();
  const ai = settings.ai;
  const [msgs, setMsgs] = useState([{ from: 'bot', text: GREETING }]);
  const [input, setInput] = useState('');
  const [busy, setBusy] = useState(false);
  const [context, setContext] = useState('');
  const [listening, setListening] = useState(false);
  const endRef = useRef();
  const SR = typeof window !== 'undefined' && (window.SpeechRecognition || window.webkitSpeechRecognition);

  useEffect(() => {
    Promise.all([api.get('/metrics'), api.get('/records')]).then(([m, r]) => {
      const last = m.data[m.data.length - 1];
      const meds = r.data.flatMap((x) => x.medicines || []).map((x) => `${x.name} ${x.dose}`).slice(0, 6);
      setContext([last && `Latest vitals: HR ${last.heartRate} bpm, BP ${last.systolic}/${last.diastolic}, sleep ${last.sleep} h, steps ${last.steps}.`, meds.length && `Current medicines: ${meds.join(', ')}.`].filter(Boolean).join(' '));
    }).catch(() => {});
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth', block: 'end' });
  }, [msgs, busy]);

  const modeLabel = ai.mode === 'local' ? 'Offline demo engine' : ai.mode === 'proxy' ? 'Secure proxy' : PROVIDERS[ai.provider].label;

  const send = async (text) => {
    const msg = text.trim();
    if (!msg || busy) return;
    const history = [...msgs, { from: 'user', text: msg }];
    setMsgs(history);
    setInput('');
    setBusy(true);
    let result;
    let notice = '';
    try {
      if (ai.mode === 'local') throw new Error('local');
      result = await askAI({ history: history.slice(1), context, cfg: ai });
    } catch (e) {
      if (e.message !== 'local') notice = `AI provider error: ${e.message}. Showing the offline analysis instead.`;
      const { data } = await api.post('/ai/chat', { message: msg });
      result = { text: data.reply.replace(/\s*\(Offline demo engine.*$/, ''), urgency: data.severity, specialty: data.specialty };
    }
    let docs = [];
    if (result.specialty) {
      try {
        docs = (await api.post('/doctors/recommend', { specialty: result.specialty, symptoms: msg })).data.slice(0, 2);
      } catch {}
    }
    setMsgs((m) => [...m, ...(notice ? [{ from: 'bot', text: notice, warn: true }] : []), { from: 'bot', ...result, docs }]);
    setBusy(false);
  };

  const listen = () => {
    if (!SR || listening) return;
    const r = new SR();
    r.lang = 'en-IN';
    r.onresult = (e) => setInput(e.results[0][0].transcript);
    r.onend = () => setListening(false);
    r.onerror = () => setListening(false);
    setListening(true);
    r.start();
  };

  return (
    <div className="chat">
      <div className="chat-head">
        <div className="row tight">
          <span className="ai-orb"><Icon name="spark" size={18} /></span>
          <div>
            <b>MedAI Assistant</b>
            <div className="tiny muted"><span className={`dot ${ai.mode === 'local' ? 'off' : 'on'}`} /> {modeLabel}</div>
          </div>
        </div>
        <div className="row tight">
          {ai.mode === 'local' && <Link to="/settings" className="btn ghost sm"><Icon name="key" size={16} /> Connect AI</Link>}
          <button className="btn ghost sm" onClick={() => setMsgs([{ from: 'bot', text: GREETING }])}>New chat</button>
        </div>
      </div>

      <div className="chat-body">
        {msgs.map((m, i) => (
          <div key={i} className={`msg ${m.from}`}>
            <div className={`bubble ${m.from} ${m.warn ? 'warn' : ''}`}><Rich text={m.text} /></div>
            {m.urgency && <span className={`sev ${m.urgency}`}>{URG[m.urgency]}</span>}
            {m.docs?.length > 0 && (
              <div className="docrecs">
                {m.docs.map((d) => (
                  <div className="docrec" key={d._id}>
                    <span className="avatar sm">{d.name.replace('Dr. ', '')[0]}</span>
                    <div className="grow">
                      <b>{d.name}</b>
                      <div className="tiny muted">{d.specialty} · {fmtNext(d.nextSlot)}</div>
                    </div>
                    <span className="match">{d.score}%</span>
                    <Link className="btn primary sm" to={`/doctors?book=${d._id}`}>Book</Link>
                  </div>
                ))}
              </div>
            )}
          </div>
        ))}
        {busy && <div className="msg bot"><div className="bubble bot typing"><i /><i /><i /></div></div>}
        <div ref={endRef} />
      </div>

      {msgs.length === 1 && (
        <div className="chips">{SUGGESTIONS.map((s) => <button key={s} className="chip" onClick={() => send(s)}>{s}</button>)}</div>
      )}
      <form className="chat-input" onSubmit={(e) => { e.preventDefault(); send(input); }}>
        {SR && <button type="button" className={`iconbtn ${listening ? 'rec' : ''}`} onClick={listen} aria-label="Speak"><Icon name="mic" /></button>}
        <input value={input} onChange={(e) => setInput(e.target.value)} placeholder={listening ? 'Listening…' : 'Describe your symptoms…'} />
        <button className="btn primary send" disabled={busy || !input.trim()} aria-label="Send"><Icon name="send" size={18} /></button>
      </form>
      <div className="tiny muted center-t disclaimer">Informational only, not a diagnosis. In an emergency call 112.</div>
    </div>
  );
}
