import { useEffect, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import api, { SPECIALTIES, ymd } from '../api/mockApi.js';
import { Empty, Icon, Modal, PageHead, Spinner, fmtNext } from '../components/ui.jsx';

function BookModal({ doctor, onClose }) {
  const navigate = useNavigate();
  const [date, setDate] = useState(doctor.nextSlot?.date || ymd());
  const [slots, setSlots] = useState([]);
  const [time, setTime] = useState('');
  const [reason, setReason] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setTime('');
    api.get(`/doctors/${doctor._id}/slots?date=${date}`).then((r) => setSlots(r.data));
  }, [date, doctor._id]);

  const book = async () => {
    setBusy(true);
    setError('');
    try {
      await api.post('/appointments', { doctorId: doctor._id, date, time, reason });
      navigate('/appointments');
    } catch (e) {
      setError(e.message);
      setBusy(false);
    }
  };

  return (
    <Modal title={`Book ${doctor.name}`} onClose={onClose}>
      <p className="muted">{doctor.specialty} · {doctor.hospital} · ₹{doctor.fee}</p>
      <label>Date<input type="date" min={ymd()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
      <div className="slots">
        {slots.map((s) => (
          <button key={s.time} disabled={!s.available} className={`slot ${time === s.time ? 'active' : ''}`} onClick={() => setTime(s.time)}>{s.time}</button>
        ))}
      </div>
      <label>Reason for visit<input value={reason} onChange={(e) => setReason(e.target.value)} placeholder="e.g. headache for 3 days" /></label>
      {error && <div className="error">{error}</div>}
      <button className="btn primary block lg" disabled={!time || busy} onClick={book}>{busy ? 'Booking…' : 'Confirm booking'}</button>
    </Modal>
  );
}

function DocCard({ d, onBook, rank }) {
  return (
    <div className={`card doc ${rank ? 'ranked' : ''}`}>
      {d.score != null && <span className="match abs">{d.score}% match</span>}
      <div className="row tight">
        <span className="avatar">{d.name.replace('Dr. ', '')[0]}</span>
        <div>
          <b>{d.name}</b>
          <div className="muted tiny">{d.specialty}</div>
        </div>
      </div>
      <div className="docmeta">
        <span><Icon name="star" size={14} /> {d.rating}</span>
        <span>{d.experience} yrs</span>
        <span>₹{d.fee}</span>
      </div>
      <div className="tiny muted">{d.hospital}</div>
      {d.reasons?.length > 0 && <div className="reasons">{d.reasons.slice(0, 3).map((r) => <span key={r} className="tag">{r}</span>)}</div>}
      <div className="row between">
        <span className="tiny nextslot"><Icon name="clock" size={14} /> {fmtNext(d.nextSlot)}</span>
        <button className="btn primary sm" onClick={() => onBook(d)}>Book</button>
      </div>
    </div>
  );
}

export default function Doctors() {
  const [params, setParams] = useSearchParams();
  const specialty = params.get('specialty') || '';
  const [q, setQ] = useState('');
  const [doctors, setDoctors] = useState([]);
  const [loading, setLoading] = useState(true);
  const [selected, setSelected] = useState(null);
  const [symptoms, setSymptoms] = useState('');
  const [recs, setRecs] = useState(null);
  const [recBusy, setRecBusy] = useState(false);

  useEffect(() => {
    setLoading(true);
    const qs = new URLSearchParams({ ...(q && { q }), ...(specialty && { specialty }) }).toString();
    api.get('/doctors?' + qs).then((r) => setDoctors(r.data)).finally(() => setLoading(false));
  }, [q, specialty]);

  useEffect(() => {
    const id = params.get('book');
    if (id && doctors.length) {
      const d = doctors.find((x) => x._id === id);
      if (d) setSelected(d);
    }
  }, [params, doctors]);

  const recommend = async (e) => {
    e?.preventDefault();
    if (!symptoms.trim()) return;
    setRecBusy(true);
    const { data } = await api.post('/doctors/recommend', { symptoms });
    setRecs(data.slice(0, 3));
    setRecBusy(false);
  };

  const closeModal = () => {
    setSelected(null);
    if (params.get('book')) {
      const p = new URLSearchParams(params);
      p.delete('book');
      setParams(p, { replace: true });
    }
  };

  return (
    <>
      <PageHead title="Find a doctor" sub="Describe what you feel and we'll rank the best fit." />

      <form className="card smart" onSubmit={recommend}>
        <div className="row tight"><span className="ai-orb"><Icon name="spark" size={16} /></span><b>Smart match</b></div>
        <div className="row nowrap">
          <input value={symptoms} onChange={(e) => setSymptoms(e.target.value)} placeholder="e.g. chest tightness and palpitations at night" />
          <button className="btn primary" disabled={recBusy || !symptoms.trim()}>{recBusy ? 'Matching…' : 'Recommend'}</button>
        </div>
        {recs && (
          <>
            <div className="tiny muted">Ranked by specialty fit (50%), rating, availability, experience and fee.</div>
            <div className="grid g3">{recs.map((d) => <DocCard key={d._id} d={d} rank onBook={setSelected} />)}</div>
          </>
        )}
      </form>

      <div className="row filters">
        <input placeholder="Search name, specialty or hospital" value={q} onChange={(e) => setQ(e.target.value)} />
        <select value={specialty} onChange={(e) => setParams(e.target.value ? { specialty: e.target.value } : {})}>
          <option value="">All specialties</option>
          {SPECIALTIES.map((s) => <option key={s}>{s}</option>)}
        </select>
      </div>
      {loading ? <Spinner label="Loading doctors…" /> : !doctors.length ? <Empty icon="doctor" title="No doctors found" text="Try a different search or specialty." /> : (
        <div className="grid g3">{doctors.map((d) => <DocCard key={d._id} d={{ ...d, score: null, reasons: [] }} onBook={setSelected} />)}</div>
      )}
      {selected && <BookModal doctor={selected} onClose={closeModal} />}
    </>
  );
}
