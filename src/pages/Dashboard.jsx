import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Area, AreaChart, Bar, BarChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import api from '../api/mockApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import { Ecg, Empty, Icon, PageHead, Spinner } from '../components/ui.jsx';

const short = (d) => d.slice(5);
const axis = { stroke: 'var(--muted)', fontSize: 11, tickLine: false, axisLine: false };
const tip = { contentStyle: { background: 'var(--card)', border: '1px solid var(--line)', borderRadius: 12, color: 'var(--ink)' } };

function wellness(m) {
  if (!m) return 0;
  const clamp = (v) => Math.max(0, Math.min(1, v));
  const steps = clamp(m.steps / 8000);
  const sleep = clamp(1 - Math.abs(m.sleep - 7.5) / 3);
  const hr = clamp(1 - Math.max(0, Math.abs(m.heartRate - 70) - 10) / 30);
  const bp = clamp(1 - Math.max(0, m.systolic - 120) / 30);
  return Math.round((steps * 0.3 + sleep * 0.3 + hr * 0.2 + bp * 0.2) * 100);
}

function Ring({ value }) {
  const r = 52;
  const c = 2 * Math.PI * r;
  return (
    <svg viewBox="0 0 130 130" className="ring">
      <defs><linearGradient id="rg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stopColor="#19d3a2" /><stop offset="1" stopColor="#5b6cff" /></linearGradient></defs>
      <circle cx="65" cy="65" r={r} fill="none" stroke="var(--line)" strokeWidth="11" />
      <circle cx="65" cy="65" r={r} fill="none" stroke="url(#rg)" strokeWidth="11" strokeLinecap="round" strokeDasharray={c} strokeDashoffset={c * (1 - value / 100)} transform="rotate(-90 65 65)" style={{ transition: 'stroke-dashoffset .8s' }} />
      <text x="65" y="64" textAnchor="middle" className="ring-num">{value}</text>
      <text x="65" y="84" textAnchor="middle" className="ring-sub">WELLNESS</text>
    </svg>
  );
}

function Tile({ icon, label, value, unit, tone }) {
  return (
    <div className="card tile">
      <span className={`tile-ico ${tone}`}><Icon name={icon} size={18} /></span>
      <div className="muted tiny">{label}</div>
      <div className="tilenum">{value}<small>{unit}</small></div>
    </div>
  );
}

function PatientDashboard({ user }) {
  const [metrics, setMetrics] = useState(null);
  const [apts, setApts] = useState([]);
  const [meds, setMeds] = useState([]);
  const [form, setForm] = useState(null);
  const [saving, setSaving] = useState(false);

  const load = () => api.get('/metrics').then((r) => { setMetrics(r.data); setForm((f) => f || r.data[r.data.length - 1]); });
  useEffect(() => {
    load();
    api.get('/appointments').then((r) => setApts(r.data.filter((a) => ['pending', 'confirmed'].includes(a.status)).slice(0, 3)));
    api.get('/records?type=prescription').then((r) => {
      const today = new Date(new Date().toDateString()).getTime();
      const active = [];
      r.data.forEach((rec) => rec.medicines.forEach((m) => {
        const end = new Date(rec.date + 'T00:00:00').getTime() + (m.days || 0) * 864e5;
        if (end >= today) active.push({ ...m, left: Math.ceil((end - today) / 864e5) });
      }));
      setMeds(active);
    });
  }, []);

  const save = async (e) => {
    e.preventDefault();
    setSaving(true);
    await api.post('/metrics', form);
    await load();
    setSaving(false);
  };

  if (!metrics || !form) return <Spinner label="Loading your health data…" />;
  const last = metrics[metrics.length - 1] || {};
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  const hour = new Date().getHours();
  const greet = hour < 12 ? 'Good morning' : hour < 18 ? 'Good afternoon' : 'Good evening';

  return (
    <>
      <PageHead title={`${greet}, ${user.name.split(' ')[0]}`} sub="Here's how you're doing today." />
      <div className="grid hero-grid">
        <div className="card herocard">
          <div className="row between nowrap">
            <div>
              <div className="muted tiny">LATEST HEART RATE</div>
              <div className="bignum">{last.heartRate}<small> bpm</small></div>
              <Link to="/live" className="tiny linkish">Open live monitor →</Link>
            </div>
            <Ring value={wellness(last)} />
          </div>
          <Ecg bpm={last.heartRate} />
        </div>
        <div className="grid g2 tiles">
          <Tile icon="pulse" label="Steps" value={last.steps?.toLocaleString()} tone="blue" />
          <Tile icon="clock" label="Sleep" value={last.sleep} unit=" h" tone="violet" />
          <Tile icon="heart" label="Blood pressure" value={`${last.systolic}/${last.diastolic}`} tone="rose" />
          <Tile icon="pill" label="Active medicines" value={meds.length} tone="mint" />
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <h3>Heart rate · 14 days</h3>
          <ResponsiveContainer width="100%" height={200}>
            <AreaChart data={metrics}>
              <defs><linearGradient id="hrg" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#19d3a2" stopOpacity=".4" /><stop offset="1" stopColor="#19d3a2" stopOpacity="0" /></linearGradient></defs>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={short} {...axis} />
              <YAxis domain={['dataMin - 5', 'dataMax + 5']} width={32} {...axis} />
              <Tooltip {...tip} />
              <Area type="monotone" dataKey="heartRate" stroke="#19d3a2" strokeWidth={2.5} fill="url(#hrg)" />
            </AreaChart>
          </ResponsiveContainer>
        </div>
        <div className="card">
          <h3>Daily steps</h3>
          <ResponsiveContainer width="100%" height={200}>
            <BarChart data={metrics}>
              <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
              <XAxis dataKey="date" tickFormatter={short} {...axis} />
              <YAxis width={36} {...axis} />
              <Tooltip {...tip} cursor={{ fill: 'var(--line)' }} />
              <Bar dataKey="steps" fill="#5b6cff" radius={[6, 6, 0, 0]} />
            </BarChart>
          </ResponsiveContainer>
        </div>
      </div>

      <div className="grid g2">
        <div className="card">
          <div className="row between"><h3>Medicine reminders</h3><Link to="/records" className="tiny linkish">Records →</Link></div>
          {!meds.length ? <p className="muted">No active prescriptions.</p> : meds.map((m, i) => (
            <div className="mini" key={i}>
              <span className="rec-ico prescription"><Icon name="pill" size={16} /></span>
              <div className="grow"><b>{m.name} {m.dose}</b><div className="tiny muted">{m.freq}</div></div>
              <span className="tag">{m.left}d left</span>
            </div>
          ))}
          <div className="divider" />
          <div className="row between"><h3>Upcoming visits</h3><Link to="/appointments" className="tiny linkish">All →</Link></div>
          {!apts.length ? <p className="muted">Nothing booked. <Link to="/doctors">Find a doctor</Link></p> : apts.map((a) => (
            <div className="mini" key={a._id}>
              <span className="avatar sm">{a.doctor.name.replace('Dr. ', '')[0]}</span>
              <div className="grow"><b>{a.doctor.name}</b><div className="tiny muted">{a.date} · {a.time}</div></div>
              <span className={`status ${a.status}`}>{a.status}</span>
            </div>
          ))}
        </div>
        <div className="card">
          <h3>Log today's readings</h3>
          <form className="logform" onSubmit={save}>
            {[['heartRate', 'Heart rate'], ['steps', 'Steps'], ['sleep', 'Sleep (h)'], ['systolic', 'Systolic'], ['diastolic', 'Diastolic']].map(([k, l]) => (
              <label key={k}>{l}<input type="number" step="any" required value={form[k]} onChange={set(k)} /></label>
            ))}
            <button className="btn primary" disabled={saving}>{saving ? 'Saving…' : 'Save'}</button>
          </form>
          <Link to="/assistant" className="btn ghost block"><Icon name="spark" size={18} /> Ask the AI assistant</Link>
        </div>
      </div>
    </>
  );
}

function DoctorDashboard({ user }) {
  const [apts, setApts] = useState(null);
  useEffect(() => { api.get('/appointments').then((r) => setApts(r.data)); }, []);
  if (!apts) return <Spinner />;
  const count = (s) => apts.filter((a) => a.status === s).length;
  const upcoming = apts.filter((a) => ['pending', 'confirmed'].includes(a.status)).slice(0, 6);
  return (
    <>
      <PageHead title={`Welcome, ${user.name}`} sub={`${user.specialty || 'Doctor'} dashboard`} />
      <div className="grid g4">
        <Tile icon="clock" label="Pending requests" value={count('pending')} tone="amber" />
        <Tile icon="check" label="Confirmed" value={count('confirmed')} tone="mint" />
        <Tile icon="shield" label="Completed" value={count('completed')} tone="blue" />
        <Tile icon="doctor" label="Patients" value={new Set(apts.map((a) => a.patientId)).size} tone="violet" />
      </div>
      <div className="card">
        <div className="row between"><h3>Next appointments</h3><Link to="/appointments" className="tiny linkish">Manage →</Link></div>
        {!upcoming.length ? <Empty icon="calendar" title="No upcoming appointments" /> : upcoming.map((a) => (
          <div className="mini" key={a._id}>
            <span className="avatar sm">{a.patient.name?.[0]}</span>
            <div className="grow"><b>{a.patient.name}</b><div className="tiny muted">{a.date} · {a.time} · {a.reason}</div></div>
            <span className={`status ${a.status}`}>{a.status}</span>
          </div>
        ))}
      </div>
    </>
  );
}

export default function Dashboard() {
  const { user } = useAuth();
  return user.role === 'doctor' ? <DoctorDashboard user={user} /> : <PatientDashboard user={user} />;
}
