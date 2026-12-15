import { useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { Ecg, Icon } from '../components/ui.jsx';

const features = [
  ['spark', 'AI health assistant', 'Chat or speak your symptoms. Bring your own Claude, OpenAI or Gemini key for real AI answers.'],
  ['doctor', 'Smart doctor matching', 'A scoring engine ranks doctors by specialty fit, rating, experience, fee and next free slot.'],
  ['pulse', 'Live vitals', 'Stream heart rate from a Bluetooth band or your own API, plus real-time air quality.'],
  ['file', 'Records and prescriptions', 'Upload reports and prescriptions, or let your doctor write them. Medicine reminders included.'],
];

export default function Landing() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [hr, setHr] = useState(72);
  const [busy, setBusy] = useState('');
  useEffect(() => {
    const id = setInterval(() => setHr((h) => Math.max(64, Math.min(84, h + Math.round((Math.random() - 0.5) * 4)))), 1200);
    return () => clearInterval(id);
  }, []);

  const demo = async (role) => {
    setBusy(role);
    try {
      await login(role === 'patient' ? { email: 'patient@medai.com', password: 'patient123' } : { email: 'doctor@medai.com', password: 'doctor123' }, false);
      navigate('/dashboard');
    } finally {
      setBusy('');
    }
  };

  return (
    <main className="landing">
      <section className="hero">
        <div className="hero-copy">
          <span className="pill"><Icon name="spark" size={14} /> AI-powered care, anywhere</span>
          <h1 className="display">Your health,<br /><span className="grad-text">understood in real time.</span></h1>
          <p className="lead">MedAI pairs an intelligent health assistant with live vitals, a smart doctor recommender and a private record vault, on your phone or laptop.</p>
          <div className="row">
            <Link className="btn primary lg" to={user ? '/dashboard' : '/signup'}>{user ? 'Open dashboard' : 'Create free account'}</Link>
            {!user && <button className="btn ghost lg" disabled={!!busy} onClick={() => demo('patient')}>{busy === 'patient' ? 'Opening…' : 'Try the demo'}</button>}
          </div>
          {!user && <p className="tiny muted">No signup needed for the demo. Or <button className="linkbtn" onClick={() => demo('doctor')}>explore as a doctor</button>.</p>}
        </div>

        <div className="hero-visual">
          <div className="glass vital">
            <div className="row between"><span className="muted tiny">LIVE HEART RATE</span><span className="livedot" /></div>
            <div className="bignum">{hr}<small> bpm</small></div>
            <Ecg bpm={hr} />
          </div>
          <div className="glass chatpeek">
            <div className="bubble user">Headache and dizzy since morning</div>
            <div className="bubble bot">Could be a tension headache. Hydrate and rest. Want me to find a neurologist?</div>
          </div>
          <div className="glass docpeek">
            <span className="avatar">R</span>
            <div><b>Dr. Rahul Verma</b><div className="muted tiny">Neurologist · Next: Tomorrow</div></div>
            <span className="match">96%</span>
          </div>
        </div>
      </section>

      <section className="features">
        {features.map(([icon, title, text]) => (
          <div className="card feature" key={title}>
            <div className="feat-ico"><Icon name={icon} size={22} /></div>
            <h3>{title}</h3>
            <p className="muted">{text}</p>
          </div>
        ))}
      </section>

      <section className="steps card">
        {[['1', 'Describe', 'Tell the assistant how you feel by text or voice.'], ['2', 'Match', 'Get ranked doctor suggestions with reasons.'], ['3', 'Book and track', 'Pick a slot, then keep reports and vitals in one place.']].map(([n, t, d]) => (
          <div className="step" key={n}><span className="stepnum">{n}</span><div><b>{t}</b><p className="muted">{d}</p></div></div>
        ))}
      </section>
    </main>
  );
}
