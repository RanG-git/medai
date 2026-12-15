// Simulated Express + MongoDB backend. REST routes, JWT-style tokens, role checks, validation,
// HTTP errors, latency. Data lives in the browser (localStorage for records, IndexedDB for files).
// Swap `request()` for real fetch calls to a real server later; the components won't change.

const DB_KEY = 'medai_db_v2';
const TOKEN_KEY = 'medai_token';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
export const newId = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36).slice(-4);
export const ymd = (d = new Date()) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

export const SPECIALTIES = ['General Physician', 'Cardiologist', 'Dermatologist', 'Neurologist', 'Pulmonologist', 'Orthopedic', 'Gastroenterologist', 'ENT Specialist'];

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

// ---------- token storage (remember me => localStorage, otherwise sessionStorage) ----------
export const tokenStore = {
  get: () => sessionStorage.getItem(TOKEN_KEY) || localStorage.getItem(TOKEN_KEY),
  set: (t, remember = true) => {
    tokenStore.clear();
    (remember ? localStorage : sessionStorage).setItem(TOKEN_KEY, t);
  },
  clear: () => {
    sessionStorage.removeItem(TOKEN_KEY);
    localStorage.removeItem(TOKEN_KEY);
  },
};

// ---------- seed data ----------
function genMetrics(seed = 1) {
  const out = [];
  for (let i = 13; i >= 0; i--) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const r = (n) => Math.abs(Math.sin(seed * 9.1 + i * n));
    out.push({
      date: ymd(d),
      heartRate: Math.round(66 + r(1.7) * 18),
      steps: Math.round(3500 + r(2.3) * 8000),
      sleep: +(5.5 + r(3.1) * 3).toFixed(1),
      systolic: Math.round(112 + r(4.2) * 16),
      diastolic: Math.round(72 + r(5.3) * 12),
    });
  }
  return out;
}

const SLOTS = ['09:00', '10:00', '11:00', '12:00', '14:00', '15:00', '16:00', '17:00'];

function seed() {
  const doctors = [
    ['Dr. Priya Sharma', 'Cardiologist', 14, 4.9, 800, 'AIIMS Delhi'],
    ['Dr. Arjun Mehta', 'General Physician', 9, 4.7, 400, 'KEM Mumbai'],
    ['Dr. Sneha Iyer', 'Dermatologist', 11, 4.8, 600, 'CMC Vellore'],
    ['Dr. Rahul Verma', 'Neurologist', 16, 4.9, 1000, 'NIMHANS Bengaluru'],
    ['Dr. Ananya Rao', 'Pulmonologist', 8, 4.6, 700, 'PGIMER Chandigarh'],
    ['Dr. Vikram Singh', 'Orthopedic', 12, 4.7, 750, 'AIIMS Jodhpur'],
    ['Dr. Meera Nair', 'Gastroenterologist', 10, 4.8, 700, 'JIPMER Puducherry'],
    ['Dr. Kabir Khan', 'ENT Specialist', 7, 4.5, 500, 'Grant Medical College'],
    ['Dr. Isha Kapoor', 'General Physician', 5, 4.6, 350, 'Fortis Gurugram'],
    ['Dr. Rohan Das', 'Cardiologist', 6, 4.5, 600, 'Apollo Kolkata'],
  ].map(([name, specialty, experience, rating, fee, hospital], i) => ({
    _id: 'doc' + (i + 1),
    name,
    email: i === 0 ? 'doctor@medai.com' : `doctor${i + 1}@medai.com`,
    password: 'doctor123',
    role: 'doctor',
    specialty,
    experience,
    rating,
    fee,
    hospital,
  }));
  const patient = { _id: 'pat1', name: 'Demo Patient', email: 'patient@medai.com', password: 'patient123', role: 'patient' };
  const day = (n) => ymd(new Date(Date.now() + n * 864e5));
  return {
    users: [...doctors, patient],
    appointments: [
      { _id: 'apt1', patientId: 'pat1', doctorId: 'doc1', date: day(1), time: '10:00', reason: 'Routine heart check-up', status: 'confirmed' },
    ],
    metrics: { pat1: genMetrics(1) },
    records: [
      {
        _id: 'rec1', patientId: 'pat1', authorId: 'doc1', authorName: 'Dr. Priya Sharma', authorRole: 'doctor', type: 'prescription',
        title: 'Blood pressure management', date: day(-3), doctorName: 'Dr. Priya Sharma',
        notes: 'Reduce salt intake. Review in 2 weeks.',
        medicines: [
          { name: 'Amlodipine', dose: '5 mg', freq: 'Once daily (morning)', days: 14 },
          { name: 'Vitamin D3', dose: '60,000 IU', freq: 'Once weekly', days: 28 },
        ],
        hasFile: false, createdAt: Date.now() - 3 * 864e5,
      },
      {
        _id: 'rec2', patientId: 'pat1', authorId: 'pat1', authorName: 'Demo Patient', authorRole: 'patient', type: 'lab',
        title: 'Complete blood count', date: day(-10), doctorName: 'City Diagnostics',
        notes: 'Hemoglobin 13.8 g/dL. All values within normal range.', medicines: [], hasFile: false, createdAt: Date.now() - 10 * 864e5,
      },
    ],
  };
}

function loadDb() {
  try {
    const raw = localStorage.getItem(DB_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const db = seed();
  saveDb(db);
  return db;
}
function saveDb(db) {
  try {
    localStorage.setItem(DB_KEY, JSON.stringify(db));
  } catch {}
}
export function clearLocalDb() {
  localStorage.removeItem(DB_KEY);
  tokenStore.clear();
}

// ---------- auth ----------
const signToken = (user) => btoa(JSON.stringify({ id: user._id, role: user.role, exp: Date.now() + 7 * 864e5 }));
function verifyToken() {
  const token = tokenStore.get();
  if (!token) throw new HttpError(401, 'Not authenticated');
  try {
    const p = JSON.parse(atob(token));
    if (p.exp < Date.now()) throw new Error('expired');
    return p;
  } catch {
    throw new HttpError(401, 'Invalid or expired token');
  }
}
const safeUser = ({ password, ...u }) => u;

// ---------- symptom engine (offline fallback + used by recommender) ----------
const CONDITIONS = [
  { keys: ['chest pain', 'chest tightness', 'palpitation', 'heart racing', 'heart'], name: 'Possible cardiac issue', specialty: 'Cardiologist', severity: 'high', advice: 'Chest symptoms can be serious. Avoid exertion and get checked soon.' },
  { keys: ['headache', 'migraine', 'dizzy', 'dizziness', 'numbness', 'seizure', 'memory'], name: 'Tension headache or migraine', specialty: 'Neurologist', severity: 'medium', advice: 'Rest in a dark, quiet room, hydrate, and track triggers like sleep and screen time.' },
  { keys: ['cough', 'shortness of breath', 'wheezing', 'breathless', 'asthma', 'breathing'], name: 'Respiratory infection or asthma', specialty: 'Pulmonologist', severity: 'medium', advice: 'Stay hydrated, avoid smoke and dust, and monitor your breathing.' },
  { keys: ['rash', 'itch', 'acne', 'skin', 'hives', 'eczema', 'hair'], name: 'Skin irritation or allergic reaction', specialty: 'Dermatologist', severity: 'low', advice: 'Avoid scratching, use a gentle moisturizer, and note any new products or foods.' },
  { keys: ['stomach', 'nausea', 'vomit', 'diarrhea', 'acidity', 'abdominal', 'constipation', 'bloating'], name: 'Gastroenteritis or acidity', specialty: 'Gastroenterologist', severity: 'medium', advice: 'Sip oral rehydration fluids and eat bland foods. See a doctor if it lasts over 2 days.' },
  { keys: ['back pain', 'joint', 'knee', 'fracture', 'sprain', 'muscle', 'shoulder', 'neck pain'], name: 'Musculoskeletal strain', specialty: 'Orthopedic', severity: 'low', advice: 'Rest the area, apply cold or heat packs, and avoid heavy lifting.' },
  { keys: ['ear', 'throat', 'sinus', 'nose', 'congestion', 'tonsil', 'hearing'], name: 'ENT infection or sinusitis', specialty: 'ENT Specialist', severity: 'low', advice: 'Try steam inhalation and warm fluids. See a doctor if there is fever or severe pain.' },
  { keys: ['fever', 'cold', 'flu', 'fatigue', 'tired', 'body ache', 'sore', 'weakness'], name: 'Viral infection (flu-like illness)', specialty: 'General Physician', severity: 'low', advice: 'Rest, drink plenty of fluids, and monitor your temperature.' },
];
const EMERGENCY = ['severe chest pain', 'cannot breathe', "can't breathe", 'unconscious', 'stroke', 'heavy bleeding', 'suicid'];

export function analyze(message) {
  const text = message.toLowerCase();
  if (EMERGENCY.some((k) => text.includes(k))) {
    return { reply: 'Your symptoms may be an emergency. Please call your local emergency number (112 in India) or go to the nearest emergency room right now.', severity: 'emergency', specialty: 'General Physician', conditions: [] };
  }
  const matches = CONDITIONS.map((c) => ({ c, score: c.keys.filter((k) => text.includes(k)).length }))
    .filter((m) => m.score > 0)
    .sort((a, b) => b.score - a.score);
  if (!matches.length) {
    return { reply: "I couldn't match that to a specific pattern. Could you tell me where it hurts, how long it has lasted, and whether you have a fever or other symptoms?", severity: null, specialty: null, conditions: [] };
  }
  const top = matches[0].c;
  return { reply: `This could be **${top.name}**. ${top.advice} (Offline demo engine. Connect an AI key in Settings for smarter answers.)`, severity: top.severity, specialty: top.specialty, conditions: matches.slice(0, 3).map((m) => m.c.name), ranked: matches.map((m) => m.c.specialty) };
}

// ---------- doctor recommendation engine ----------
function nextSlot(db, doctorId) {
  const now = new Date();
  for (let d = 0; d < 7; d++) {
    const date = ymd(new Date(now.getTime() + d * 864e5));
    const taken = db.appointments.filter((a) => a.doctorId === doctorId && a.date === date && a.status !== 'cancelled').map((a) => a.time);
    const free = SLOTS.find((t) => !taken.includes(t) && (d > 0 || parseInt(t) > now.getHours() + 1));
    if (free) return { date, time: free, daysAway: d };
  }
  return null;
}

function recommend(db, { symptoms = '', specialty }) {
  let specialties = [];
  if (specialty) specialties = [specialty];
  else if (symptoms.trim()) specialties = [...new Set(analyze(symptoms).ranked || [])].slice(0, 3);
  return db.users
    .filter((u) => u.role === 'doctor')
    .map((d) => {
      const slot = nextSlot(db, d._id);
      const idx = specialties.indexOf(d.specialty);
      const match = idx >= 0 ? 1 - idx * 0.2 : specialties.length === 0 || d.specialty === 'General Physician' ? 0.4 : 0;
      const rating = Math.max(0, Math.min(1, d.rating - 4));
      const exp = Math.min(d.experience / 20, 1);
      const cheap = 1 - Math.min(d.fee, 1200) / 1200;
      const avail = slot ? Math.max(0.2, 1 - slot.daysAway * 0.15) : 0;
      const score = 0.5 * match + 0.2 * rating + 0.1 * exp + 0.08 * cheap + 0.12 * avail;
      const reasons = [];
      if (idx >= 0) reasons.push(idx === 0 ? `Best specialty match: ${d.specialty}` : `Related specialty: ${d.specialty}`);
      else if (d.specialty === 'General Physician') reasons.push('Good first point of contact');
      if (d.rating >= 4.8) reasons.push(`Top rated ${d.rating}`);
      if (d.experience >= 12) reasons.push(`${d.experience} yrs experience`);
      if (slot && slot.daysAway <= 1) reasons.push(slot.daysAway === 0 ? 'Available today' : 'Available tomorrow');
      if (d.fee <= 450) reasons.push('Affordable fee');
      return { ...safeUser(d), nextSlot: slot, score: Math.round(score * 100), reasons };
    })
    .sort((a, b) => b.score - a.score);
}

// ---------- controllers ----------
const routes = {
  'POST /auth/signup': ({ db, body }) => {
    const { name, email, password, role = 'patient', specialty } = body;
    if (!name?.trim() || !email || !password) throw new HttpError(400, 'Name, email and password are required');
    if (!/^\S+@\S+\.\S+$/.test(email)) throw new HttpError(400, 'Enter a valid email address');
    if (password.length < 6) throw new HttpError(400, 'Password must be at least 6 characters');
    if (db.users.some((u) => u.email.toLowerCase() === email.toLowerCase())) throw new HttpError(409, 'Email already registered');
    const user = { _id: newId(), name: name.trim(), email, password, role: role === 'doctor' ? 'doctor' : 'patient' };
    if (user.role === 'doctor') Object.assign(user, { specialty: specialty || 'General Physician', experience: 1, rating: 4.5, fee: 500, hospital: 'MedAI Clinic' });
    db.users.push(user);
    if (user.role === 'patient') db.metrics[user._id] = genMetrics(db.users.length);
    return { token: signToken(user), user: safeUser(user) };
  },
  'POST /auth/login': ({ db, body }) => {
    const user = db.users.find((u) => u.email.toLowerCase() === (body.email || '').trim().toLowerCase());
    if (!user || user.password !== body.password) throw new HttpError(401, 'Invalid email or password');
    return { token: signToken(user), user: safeUser(user) };
  },
  'GET /auth/me': ({ db }) => {
    const { id } = verifyToken();
    const user = db.users.find((u) => u._id === id);
    if (!user) throw new HttpError(401, 'User no longer exists');
    return { user: safeUser(user) };
  },
  'GET /doctors': ({ db, query }) => {
    let list = recommend(db, {}).sort((a, b) => b.rating - a.rating);
    if (query.q) list = list.filter((d) => (d.name + d.specialty + d.hospital).toLowerCase().includes(query.q.toLowerCase()));
    if (query.specialty) list = list.filter((d) => d.specialty === query.specialty);
    return list;
  },
  'POST /doctors/recommend': ({ db, body }) => {
    verifyToken();
    return recommend(db, body).slice(0, 5);
  },
  'GET /doctors/:id/slots': ({ db, params, query }) => {
    const taken = db.appointments.filter((a) => a.doctorId === params.id && a.date === query.date && a.status !== 'cancelled').map((a) => a.time);
    const isToday = query.date === ymd();
    const hour = new Date().getHours();
    return SLOTS.map((time) => ({ time, available: !taken.includes(time) && !(isToday && parseInt(time) <= hour + 1) }));
  },
  'GET /appointments': ({ db }) => {
    const { id, role } = verifyToken();
    return db.appointments
      .filter((a) => (role === 'doctor' ? a.doctorId === id : a.patientId === id))
      .map((a) => ({ ...a, doctor: safeUser(db.users.find((u) => u._id === a.doctorId) || {}), patient: safeUser(db.users.find((u) => u._id === a.patientId) || {}) }))
      .sort((a, b) => (a.date + a.time).localeCompare(b.date + b.time));
  },
  'POST /appointments': ({ db, body }) => {
    const { id, role } = verifyToken();
    if (role !== 'patient') throw new HttpError(403, 'Only patients can book appointments');
    const { doctorId, date, time, reason } = body;
    if (!doctorId || !date || !time) throw new HttpError(400, 'Doctor, date and time are required');
    if (db.appointments.some((a) => a.doctorId === doctorId && a.date === date && a.time === time && a.status !== 'cancelled'))
      throw new HttpError(409, 'That slot was just taken. Please pick another.');
    const apt = { _id: newId(), patientId: id, doctorId, date, time, reason: reason || 'General consultation', status: 'pending' };
    db.appointments.push(apt);
    return apt;
  },
  'PATCH /appointments/:id': ({ db, params, body }) => {
    const { id, role } = verifyToken();
    const apt = db.appointments.find((a) => a._id === params.id);
    if (!apt) throw new HttpError(404, 'Appointment not found');
    if (apt.patientId !== id && apt.doctorId !== id) throw new HttpError(403, 'Not allowed');
    if (role === 'patient' && body.status !== 'cancelled') throw new HttpError(403, 'Patients can only cancel');
    apt.status = body.status;
    return apt;
  },
  'GET /metrics': ({ db }) => {
    const { id } = verifyToken();
    return db.metrics[id] || [];
  },
  'POST /metrics': ({ db, body }) => {
    const { id } = verifyToken();
    const list = (db.metrics[id] = db.metrics[id] || []);
    const today = ymd();
    const entry = { date: today, heartRate: +body.heartRate, steps: +body.steps, sleep: +body.sleep, systolic: +body.systolic, diastolic: +body.diastolic };
    const idx = list.findIndex((m) => m.date === today);
    if (idx >= 0) list[idx] = entry;
    else list.push(entry);
    return entry;
  },
  'GET /records': ({ db, query }) => {
    const { id, role } = verifyToken();
    let list = role === 'doctor' ? db.records.filter((r) => r.authorId === id) : db.records.filter((r) => r.patientId === id);
    if (query.type) list = list.filter((r) => r.type === query.type);
    return list
      .map((r) => ({ ...r, patientName: db.users.find((u) => u._id === r.patientId)?.name }))
      .sort((a, b) => b.date.localeCompare(a.date) || b.createdAt - a.createdAt);
  },
  'POST /records': ({ db, body }) => {
    const { id, role } = verifyToken();
    if (!body.title?.trim()) throw new HttpError(400, 'Title is required');
    const author = db.users.find((u) => u._id === id);
    let patientId = id;
    let type = ['prescription', 'report', 'lab', 'other'].includes(body.type) ? body.type : 'other';
    if (role === 'doctor') {
      if (!body.patientId) throw new HttpError(400, 'Choose a patient');
      if (!db.appointments.some((a) => a.doctorId === id && a.patientId === body.patientId)) throw new HttpError(403, 'You can only prescribe to your own patients');
      patientId = body.patientId;
      type = 'prescription';
    }
    const rec = {
      _id: body._id || newId(), patientId, authorId: id, authorName: author.name, authorRole: role, type,
      title: body.title.trim(), notes: body.notes || '', date: body.date || ymd(), doctorName: body.doctorName || (role === 'doctor' ? author.name : ''),
      medicines: (body.medicines || []).filter((m) => m.name?.trim()),
      hasFile: !!body.hasFile, fileName: body.fileName, fileType: body.fileType, fileSize: body.fileSize, createdAt: Date.now(),
    };
    db.records.push(rec);
    return rec;
  },
  'DELETE /records/:id': ({ db, params }) => {
    const { id } = verifyToken();
    const rec = db.records.find((r) => r._id === params.id);
    if (!rec) throw new HttpError(404, 'Record not found');
    if (rec.authorId !== id) throw new HttpError(403, 'You can only delete records you added');
    db.records = db.records.filter((r) => r._id !== params.id);
    return { ok: true };
  },
  'POST /ai/chat': ({ body }) => {
    verifyToken();
    if (!body.message?.trim()) throw new HttpError(400, 'Message is required');
    return analyze(body.message);
  },
};

function matchRoute(method, path) {
  for (const key of Object.keys(routes)) {
    const [m, pattern] = key.split(' ');
    if (m !== method) continue;
    const pp = pattern.split('/');
    const ap = path.split('/');
    if (pp.length !== ap.length) continue;
    const params = {};
    if (pp.every((seg, i) => (seg.startsWith(':') ? ((params[seg.slice(1)] = ap[i]), true) : seg === ap[i]))) return { handler: routes[key], params };
  }
  return null;
}

async function request(method, url, body = {}) {
  await sleep(150 + Math.random() * 250);
  const [path, qs] = url.split('?');
  const query = Object.fromEntries(new URLSearchParams(qs || ''));
  const route = matchRoute(method, path);
  if (!route) throw new HttpError(404, `Cannot ${method} ${path}`);
  const db = loadDb();
  const data = route.handler({ db, body, query, params: route.params });
  saveDb(db);
  return { data, status: 200 };
}

const api = {
  get: (url) => request('GET', url),
  post: (url, body) => request('POST', url, body),
  patch: (url, body) => request('PATCH', url, body),
  delete: (url) => request('DELETE', url),
};
export default api;
