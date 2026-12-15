// Real-time data sources: simulator, Bluetooth heart-rate band, custom API polling, Open-Meteo air quality.

export function startSimulator(onSample) {
  let hr = 74;
  const id = setInterval(() => {
    hr += (Math.random() - 0.5) * 4 + (74 - hr) * 0.08;
    onSample({ hr: Math.round(hr), spo2: Math.round(96 + Math.random() * 3), temp: +(36.5 + Math.random() * 0.4).toFixed(1) });
  }, 1000);
  return () => clearInterval(id);
}

export const bleSupported = () => typeof navigator !== 'undefined' && !!navigator.bluetooth;

// Standard BLE Heart Rate Service (chest straps, most fitness bands in broadcast mode). Chrome/Edge only.
export async function connectHeartRateBand(onSample, onDisconnect) {
  const device = await navigator.bluetooth.requestDevice({ filters: [{ services: ['heart_rate'] }] });
  device.addEventListener('gattserverdisconnected', onDisconnect);
  const server = await device.gatt.connect();
  const service = await server.getPrimaryService('heart_rate');
  const ch = await service.getCharacteristic('heart_rate_measurement');
  await ch.startNotifications();
  ch.addEventListener('characteristicvaluechanged', (e) => {
    const v = e.target.value;
    const hr = v.getUint8(0) & 1 ? v.getUint16(1, true) : v.getUint8(1);
    onSample({ hr, spo2: null, temp: null });
  });
  return { name: device.name || 'Heart-rate device', disconnect: () => device.gatt.connected && device.gatt.disconnect() };
}

function normalize(json) {
  const o = json?.data ?? json?.result ?? json;
  const pick = (...keys) => {
    for (const k of keys) if (o?.[k] != null && !isNaN(+o[k])) return +o[k];
    return null;
  };
  return { hr: pick('heartRate', 'heart_rate', 'hr', 'bpm', 'pulse'), spo2: pick('spo2', 'SpO2', 'oxygen', 'oxygenSaturation'), temp: pick('temperature', 'temp', 'bodyTemp', 'body_temp') };
}

export async function fetchCustom(cfg) {
  if (!cfg.url) throw new Error('Add your endpoint URL in Settings first.');
  const headers = {};
  if (cfg.apiKey) headers[cfg.header || 'Authorization'] = cfg.scheme === 'none' ? cfg.apiKey : `Bearer ${cfg.apiKey}`;
  const res = await fetch(cfg.url, { headers });
  if (!res.ok) throw new Error(`API responded ${res.status}`);
  const s = normalize(await res.json());
  if (s.hr == null && s.spo2 == null && s.temp == null) throw new Error('JSON had no heartRate / spo2 / temperature fields.');
  return s;
}

export function startPolling(cfg, onSample, onError) {
  let stopped = false;
  const tick = async () => {
    try {
      const s = await fetchCustom(cfg);
      if (!stopped) onSample(s);
    } catch (e) {
      if (!stopped) onError(e.message || 'Request failed');
    }
  };
  tick();
  const id = setInterval(tick, Math.max(2, +cfg.interval || 5) * 1000);
  return () => {
    stopped = true;
    clearInterval(id);
  };
}

// Open-Meteo: free, no API key, real-time.
export async function fetchEnvironment(lat, lon) {
  const [air, wx] = await Promise.all([
    fetch(`https://air-quality-api.open-meteo.com/v1/air-quality?latitude=${lat}&longitude=${lon}&current=us_aqi,pm2_5,pm10`).then((r) => r.json()),
    fetch(`https://api.open-meteo.com/v1/forecast?latitude=${lat}&longitude=${lon}&current=temperature_2m,relative_humidity_2m`).then((r) => r.json()),
  ]);
  return {
    aqi: air.current?.us_aqi,
    pm25: air.current?.pm2_5,
    pm10: air.current?.pm10,
    temp: wx.current?.temperature_2m,
    humidity: wx.current?.relative_humidity_2m,
    time: air.current?.time,
  };
}
