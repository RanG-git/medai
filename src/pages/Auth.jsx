import { useState } from 'react';
import { Link, Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { SPECIALTIES } from '../api/mockApi.js';
import { Ecg, Icon } from '../components/ui.jsx';

function Side() {
  return (
    <div className="auth-side">
      <h2 className="display sm">Care that keeps pace with you.</h2>
      <p>AI guidance, doctor matching and live vitals in one calm place.</p>
      <Ecg bpm={70} />
      <ul className="ticks">
        <li><Icon name="check" size={16} /> Works on phone and laptop</li>
        <li><Icon name="check" size={16} /> Your data stays in your browser</li>
        <li><Icon name="check" size={16} /> Bring your own AI key</li>
      </ul>
    </div>
  );
}

function usePost(fn) {
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const navigate = useNavigate();
  const submit = async (e) => {
    e.preventDefault();
    setError('');
    setBusy(true);
    try {
      await fn();
      navigate('/dashboard');
    } catch (err) {
      setError(err.message || 'Something went wrong');
      setBusy(false);
    }
  };
  return { error, busy, submit };
}

export function Login() {
  const { user, login } = useAuth();
  const [form, setForm] = useState({ email: '', password: '' });
  const [remember, setRemember] = useState(true);
  const [show, setShow] = useState(false);
  const { error, busy, submit } = usePost(() => login(form, remember));
  if (user) return <Navigate to="/dashboard" replace />;
  return (
    <main className="authwrap">
      <Side />
      <div className="auth-form card">
        <h2>Welcome back</h2>
        <p className="muted">Log in to continue to your dashboard.</p>
        <form onSubmit={submit}>
          <label>Email<input type="email" autoComplete="email" required value={form.email} onChange={(e) => setForm({ ...form, email: e.target.value })} /></label>
          <label>Password
            <div className="pwd">
              <input type={show ? 'text' : 'password'} autoComplete="current-password" required value={form.password} onChange={(e) => setForm({ ...form, password: e.target.value })} />
              <button type="button" className="linkbtn" onClick={() => setShow(!show)}>{show ? 'Hide' : 'Show'}</button>
            </div>
          </label>
          <label className="check"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} /> Keep me signed in on this device</label>
          {error && <div className="error">{error}</div>}
          <button className="btn primary block lg" disabled={busy}>{busy ? 'Signing in…' : 'Sign in'}</button>
        </form>
        <div className="demo">
          <span className="muted tiny">Demo accounts</span>
          <button type="button" className="btn ghost sm" onClick={() => setForm({ email: 'patient@medai.com', password: 'patient123' })}>Patient</button>
          <button type="button" className="btn ghost sm" onClick={() => setForm({ email: 'doctor@medai.com', password: 'doctor123' })}>Doctor</button>
        </div>
        <p className="muted center-t">New here? <Link to="/signup">Create an account</Link></p>
      </div>
    </main>
  );
}

export function Signup() {
  const { user, signup } = useAuth();
  const [form, setForm] = useState({ name: '', email: '', password: '', role: 'patient', specialty: 'General Physician' });
  const { error, busy, submit } = usePost(() => signup(form, true));
  if (user) return <Navigate to="/dashboard" replace />;
  const set = (k) => (e) => setForm({ ...form, [k]: e.target.value });
  return (
    <main className="authwrap">
      <Side />
      <div className="auth-form card">
        <h2>Create your account</h2>
        <p className="muted">Your profile is saved in this browser right after you register.</p>
        <form onSubmit={submit}>
          <div className="seg">
            {['patient', 'doctor'].map((r) => (
              <button type="button" key={r} className={form.role === r ? 'active' : ''} onClick={() => setForm({ ...form, role: r })}>I'm a {r}</button>
            ))}
          </div>
          <label>Full name<input required autoComplete="name" value={form.name} onChange={set('name')} /></label>
          <label>Email<input type="email" required autoComplete="email" value={form.email} onChange={set('email')} /></label>
          <label>Password<input type="password" required minLength={6} autoComplete="new-password" value={form.password} onChange={set('password')} placeholder="At least 6 characters" /></label>
          {form.role === 'doctor' && (
            <label>Specialty<select value={form.specialty} onChange={set('specialty')}>{SPECIALTIES.map((s) => <option key={s}>{s}</option>)}</select></label>
          )}
          {error && <div className="error">{error}</div>}
          <button className="btn primary block lg" disabled={busy}>{busy ? 'Creating…' : 'Create account'}</button>
        </form>
        <p className="muted center-t">Already registered? <Link to="/login">Log in</Link></p>
      </div>
    </main>
  );
}
