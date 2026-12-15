import { useEffect, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { CartesianGrid, Line, LineChart, ResponsiveContainer, YAxis } from 'recharts';
import api from '../api/mockApi.js';
import { bleSupported, connectHeartRateBand, fetchEnvironment, startPolling, startSimulator } from '../api/live.js';
import { useSettings } from '../context/SettingsContext.jsx';
import { Ecg, Icon, PageHead } from '../components/ui.jsx';

const MAX = 60;
const zone = (hr) => (hr < 50 ? ['Low', 'warn'] : hr <= 100 ? ['Normal', 'ok'] : hr <= 140 ? ['Elevated', 'warn'] : ['High', 'bad']);
const aqiLabel = (a) => (a == null ? ['–', ''] : a <= 50 ? ['Good', 'ok'] : a <= 100 ? ['Moderate', 'warn'] : a <= 150 ? ['Unhealthy for sensitive', 'warn'] : ['Unhealthy', 'bad']);

export default function Live() {
  const { settings } = useSettings();
  const [source, setSource] = useState('sim');
  const [running, setRunning] = useState(true);
  const [samples, setSamples] = useState([]);
  const [latest, setLatest] = useState({});
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const [device, setDevice] = useState(null);
  const [env, setEnv] = useState(null);
  const [envBusy, setEnvBusy] = useState(false);
  const [saved, setSaved] = useState(false);
  const stopRef = useRef(null);
  const apiOk = !!settings.live.url;

  const onSample = (s) => {
    setError('');
    setLatest((prev) => ({ hr: s.hr ?? prev.hr, spo2: s.spo2 ?? prev.spo2, temp: s.temp ?? prev.temp }));
    if (s.hr != null) setSamples((a) => [...a.slice(-(MAX - 1)), { t: Date.now(), hr: s.hr }]);
  };

  useEffect(() => {
    stopRef.current?.();
    stopRef.current = null;
    setError('');
    if (!running) return;
    if (source === 'sim') {
      setStatus('Simulated demo stream');
      stopRef.current = startSimulator(onSample);
    } else if (source === 'api') {
      if (!apiOk) {
        setStatus('');
        return;
      }
      setStatus(`Polling every ${settings.live.interval}s`);
      stopRef.current = startPolling(settings.live, onSample, setError);
    }
    return () => stopRef.current?.();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [source, running, apiOk]);

  useEffect(() => () => device?.disconnect?.(), [device]);

  const connectBle = async () => {
    setError('');
    try {
      stopRef.current?.();
      const d = await connectHeartRateBand(onSample, () => { setDevice(null); setStatus('Device disconnected'); });
      setDevice(d);
      setStatus(`Connected to ${d.name}`);
    } catch (e) {
      setError(e.name === 'NotFoundError' ? 'No device chosen.' : e.message);
    }
  };

  const loadEnv = () => {
    if (!navigator.geolocation) return setError('Location is not available in this browser.');
    setEnvBusy(true);
    navigator.geolocation.getCurrentPosition(
      async (p) => {
        try {
          setEnv(await fetchEnvironment(p.coords.latitude, p.coords.longitude));
        } catch {
          setError('Could not reach the air-quality service.');
        }
        setEnvBusy(false);
      },
      () => { setError('Location permission was denied.'); setEnvBusy(false); },
      { timeout: 10000 }
    );
  };

  const saveSnapshot = async () => {
    if (!samples.length) return;
    const avg = Math.round(samples.reduce((a, s) => a + s.hr, 0) / samples.length);
    const { data } = await api.get('/metrics');
    const base = data[data.length - 1] || { steps: 0, sleep: 7, systolic: 118, diastolic: 78 };
    await api.post('/metrics', { ...base, heartRate: avg });
    setSaved(true);
    setTimeout(() => setSaved(false), 2500);
  };

  const [zl, zc] = zone(latest.hr || 0);
  const [al, ac] = aqiLabel(env?.aqi);
  const alert = latest.hr > 120 || (latest.hr && latest.hr < 45);

  return (
    <>
      <PageHead title="Live monitor" sub="Real-time vitals from a device, an API, or a demo stream." />

      <div className="seg three">
        {[['sim', 'Demo stream'], ['ble', 'Bluetooth band'], ['api', 'My API']].map(([v, l]) => (
          <button key={v} className={source === v ? 'active' : ''} onClick={() => { setSource(v); setSamples([]); setLatest({}); }}>{l}</button>
        ))}
      </div>

      {alert && <div className="error"><b>Heads up:</b> your heart rate is outside the usual resting range. If you feel unwell, rest and seek medical help.</div>}
      {error && <div className="error">{error}</div>}

      <div className="grid live-grid">
        <div className="card livecard">
          <div className="row between nowrap">
            <div>
              <div className="muted tiny">HEART RATE {status && `· ${status.toUpperCase()}`}</div>
              <div className="bignum xl">{latest.hr ?? '--'}<small> bpm</small></div>
              {latest.hr != null && <span className={`sev ${zc}`}>{zl}</span>}
            </div>
            <span className={`livedot big ${running && (source !== 'ble' || device) && latest.hr != null ? '' : 'off'}`} />
          </div>
          <Ecg bpm={latest.hr || 60} />
          <div className="chartbox">
            <ResponsiveContainer width="100%" height={140}>
              <LineChart data={samples}>
                <CartesianGrid strokeDasharray="3 3" stroke="var(--line)" vertical={false} />
                <YAxis domain={['dataMin - 6', 'dataMax + 6']} width={30} stroke="var(--muted)" fontSize={11} tickLine={false} axisLine={false} />
                <Line type="monotone" dataKey="hr" stroke="#19d3a2" strokeWidth={2.5} dot={false} isAnimationActive={false} />
              </LineChart>
            </ResponsiveContainer>
          </div>
          <div className="row">
            {source === 'sim' && <button className="btn ghost sm" onClick={() => setRunning(!running)}>{running ? 'Pause' : 'Resume'}</button>}
            {source === 'ble' && !device && <button className="btn primary" onClick={connectBle} disabled={!bleSupported()}><Icon name="bluetooth" size={18} /> Connect heart-rate band</button>}
            {source === 'ble' && device && <button className="btn ghost sm" onClick={() => { device.disconnect(); setDevice(null); }}>Disconnect</button>}
            <button className="btn primary sm" disabled={!samples.length} onClick={saveSnapshot}>{saved ? 'Saved ✓' : 'Save to my dashboard'}</button>
          </div>
          {source === 'ble' && !bleSupported() && <p className="tiny muted">Web Bluetooth needs Chrome or Edge on desktop or Android (not iPhone/Safari). Use the API option instead.</p>}
          {source === 'api' && !apiOk && <p className="tiny muted">No endpoint saved yet. <Link to="/settings">Add your API URL and key in Settings</Link>.</p>}
          {source === 'ble' && bleSupported() && !device && <p className="tiny muted">Works with chest straps and bands that broadcast the standard Heart Rate profile.</p>}
        </div>

        <div className="grid g2 tiles">
          <div className="card tile"><span className="tile-ico blue"><Icon name="cloud" size={18} /></span><div className="muted tiny">SpO₂</div><div className="tilenum">{latest.spo2 ?? '--'}<small>%</small></div></div>
          <div className="card tile"><span className="tile-ico rose"><Icon name="heart" size={18} /></span><div className="muted tiny">Body temp</div><div className="tilenum">{latest.temp ?? '--'}<small> °C</small></div></div>
          <div className="card envcard">
            <div className="row between"><b>Air quality near you</b><button className="btn ghost sm" onClick={loadEnv} disabled={envBusy}>{envBusy ? 'Locating…' : env ? 'Refresh' : 'Use my location'}</button></div>
            {env ? (
              <>
                <div className="row envrow">
                  <div><div className="muted tiny">US AQI</div><div className="tilenum">{env.aqi ?? '–'}</div><span className={`sev ${ac}`}>{al}</span></div>
                  <div><div className="muted tiny">PM2.5</div><div className="tilenum sm">{env.pm25}</div></div>
                  <div><div className="muted tiny">Temp</div><div className="tilenum sm">{env.temp}°</div></div>
                  <div><div className="muted tiny">Humidity</div><div className="tilenum sm">{env.humidity}%</div></div>
                </div>
                <p className="tiny muted">{env.aqi > 100 ? 'Air is poor today. Consider indoor exercise and a mask outdoors.' : 'Air quality is fine for outdoor activity.'} Live data from Open-Meteo.</p>
              </>
            ) : <p className="tiny muted">Real-time air quality and weather from Open-Meteo, no API key needed.</p>}
          </div>
        </div>
      </div>
    </>
  );
}
