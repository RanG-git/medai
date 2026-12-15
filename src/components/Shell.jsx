import { Link, NavLink, Navigate, Outlet, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext.jsx';
import { useSettings } from '../context/SettingsContext.jsx';
import { Icon, Logo, Spinner } from './ui.jsx';

const patientNav = [
  ['/dashboard', 'Home', 'home'],
  ['/assistant', 'AI Assistant', 'spark'],
  ['/doctors', 'Doctors', 'doctor'],
  ['/records', 'Records', 'file'],
  ['/live', 'Live', 'pulse'],
  ['/appointments', 'Appointments', 'calendar'],
  ['/settings', 'Settings', 'gear'],
];
const doctorNav = [
  ['/dashboard', 'Home', 'home'],
  ['/appointments', 'Appointments', 'calendar'],
  ['/records', 'Prescriptions', 'file'],
  ['/settings', 'Settings', 'gear'],
];
const MOBILE_TABS = ['/dashboard', '/assistant', '/doctors', '/records', '/live'];

function ThemeToggle() {
  const { settings, update } = useSettings();
  const dark = settings.theme === 'dark';
  return (
    <button className="iconbtn" aria-label="Toggle theme" onClick={() => update('theme', dark ? 'light' : 'dark')}>
      <Icon name={dark ? 'sun' : 'moon'} />
    </button>
  );
}

export function PublicLayout() {
  const { user } = useAuth();
  return (
    <>
      <header className="pubbar">
        <Link to="/" className="brand"><Logo /> MedAI</Link>
        <nav className="row">
          <ThemeToggle />
          {user ? (
            <Link to="/dashboard" className="btn primary">Open app</Link>
          ) : (
            <>
              <Link to="/login" className="btn ghost">Log in</Link>
              <Link to="/signup" className="btn primary hide-sm">Get started</Link>
            </>
          )}
        </nav>
      </header>
      <Outlet />
      <footer className="footer">MedAI is an informational demo and not a substitute for professional medical advice. In an emergency call 112.</footer>
    </>
  );
}

export function ProtectedRoute({ role }) {
  const { user, loading } = useAuth();
  if (loading) return <Spinner />;
  if (!user) return <Navigate to="/login" replace />;
  if (role && user.role !== role) return <Navigate to="/dashboard" replace />;
  return <Outlet />;
}

export function AppShell() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const nav = user.role === 'doctor' ? doctorNav : patientNav;
  const tabs = user.role === 'doctor' ? doctorNav : patientNav.filter((n) => MOBILE_TABS.includes(n[0]));
  const initials = user.name.split(' ').map((w) => w[0]).slice(0, 2).join('').toUpperCase();

  return (
    <div className="app">
      <aside className="side">
        <Link to="/dashboard" className="brand"><Logo /> MedAI</Link>
        <nav className="sidenav">
          {nav.map(([to, label, icon]) => (
            <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
              <Icon name={icon} /> {label}
            </NavLink>
          ))}
        </nav>
        <div className="side-foot">
          <div className="usercard">
            <span className="avatar sm">{initials}</span>
            <div><b>{user.name}</b><div className="muted tiny">{user.role}</div></div>
          </div>
          <div className="row">
            <ThemeToggle />
            <button className="btn ghost grow" onClick={() => { logout(); navigate('/'); }}><Icon name="logout" size={18} /> Log out</button>
          </div>
        </div>
      </aside>

      <div className="main">
        <header className="topbar">
          <Link to="/dashboard" className="brand"><Logo size={30} /> MedAI</Link>
          <div className="row tight">
            <ThemeToggle />
            {user.role === 'patient' && <Link className="iconbtn" to="/appointments" aria-label="Appointments"><Icon name="calendar" /></Link>}
            <Link className="iconbtn" to="/settings" aria-label="Settings"><Icon name="gear" /></Link>
          </div>
        </header>
        <div className="page"><Outlet /></div>
      </div>

      <nav className="tabbar">
        {tabs.map(([to, label, icon]) => (
          <NavLink key={to} to={to} className={({ isActive }) => (isActive ? 'active' : '')}>
            <Icon name={icon} size={22} />
            <span>{label.replace('AI Assistant', 'AI')}</span>
          </NavLink>
        ))}
      </nav>
    </div>
  );
}
