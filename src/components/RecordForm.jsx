import { useState } from 'react';
import api, { newId, ymd } from '../api/mockApi.js';
import { putFile } from '../api/files.js';
import { Icon, Modal } from './ui.jsx';

const MAX = 5 * 1024 * 1024;
const emptyMed = () => ({ name: '', dose: '', freq: '', days: 7 });

// Used by patients (upload a prescription/report) and by doctors (write a prescription for a patient).
export default function RecordForm({ patient, onClose, onSaved }) {
  const isDoctor = !!patient;
  const [type, setType] = useState(isDoctor ? 'prescription' : 'report');
  const [title, setTitle] = useState('');
  const [date, setDate] = useState(ymd());
  const [doctorName, setDoctorName] = useState('');
  const [notes, setNotes] = useState('');
  const [meds, setMeds] = useState([emptyMed()]);
  const [file, setFile] = useState(null);
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  const setMed = (i, k, v) => setMeds(meds.map((m, j) => (j === i ? { ...m, [k]: v } : m)));
  const pick = (e) => {
    const f = e.target.files?.[0];
    if (!f) return;
    if (f.size > MAX) return setError('File is larger than 5 MB.');
    setError('');
    setFile(f);
  };

  const save = async (e) => {
    e.preventDefault();
    setBusy(true);
    setError('');
    try {
      const _id = newId();
      if (file) await putFile(_id, file);
      await api.post('/records', {
        _id, type, title, date, doctorName, notes, patientId: patient?.id,
        medicines: type === 'prescription' ? meds.map((m) => ({ ...m, days: +m.days || 0 })) : [],
        hasFile: !!file, fileName: file?.name, fileType: file?.type, fileSize: file?.size,
      });
      onSaved();
    } catch (err) {
      setError(err.message || 'Could not save');
      setBusy(false);
    }
  };

  return (
    <Modal title={isDoctor ? `Prescription for ${patient.name}` : 'Add a record'} onClose={onClose}>
      <form onSubmit={save}>
        {!isDoctor && (
          <div className="seg four">
            {[['prescription', 'Prescription'], ['report', 'Report'], ['lab', 'Lab test'], ['other', 'Other']].map(([v, l]) => (
              <button type="button" key={v} className={type === v ? 'active' : ''} onClick={() => setType(v)}>{l}</button>
            ))}
          </div>
        )}
        <label>Title<input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder={type === 'prescription' ? 'e.g. Fever and cold treatment' : 'e.g. Chest X-ray report'} /></label>
        <div className="row nowrap">
          <label className="grow">Date<input type="date" max={ymd()} value={date} onChange={(e) => setDate(e.target.value)} /></label>
          {!isDoctor && <label className="grow">Doctor / lab<input value={doctorName} onChange={(e) => setDoctorName(e.target.value)} placeholder="Optional" /></label>}
        </div>

        {type === 'prescription' && (
          <div className="meds">
            <div className="row between"><b>Medicines</b><button type="button" className="btn ghost sm" onClick={() => setMeds([...meds, emptyMed()])}><Icon name="plus" size={16} /> Add</button></div>
            {meds.map((m, i) => (
              <div className="medrow" key={i}>
                <input placeholder="Medicine" value={m.name} onChange={(e) => setMed(i, 'name', e.target.value)} />
                <input placeholder="Dose" value={m.dose} onChange={(e) => setMed(i, 'dose', e.target.value)} />
                <input placeholder="How often" value={m.freq} onChange={(e) => setMed(i, 'freq', e.target.value)} />
                <input type="number" min="1" placeholder="Days" value={m.days} onChange={(e) => setMed(i, 'days', e.target.value)} />
                {meds.length > 1 && <button type="button" className="iconbtn" aria-label="Remove" onClick={() => setMeds(meds.filter((_, j) => j !== i))}><Icon name="trash" size={18} /></button>}
              </div>
            ))}
          </div>
        )}

        <label>Notes<textarea rows={3} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="Instructions, findings, follow-up…" /></label>

        <label className="drop">
          <Icon name="upload" size={22} />
          <span>{file ? file.name : 'Attach a photo or PDF (max 5 MB)'}</span>
          <input type="file" accept="image/*,application/pdf" onChange={pick} hidden />
        </label>
        {error && <div className="error">{error}</div>}
        <button className="btn primary block lg" disabled={busy}>{busy ? 'Saving…' : isDoctor ? 'Send prescription' : 'Save record'}</button>
      </form>
    </Modal>
  );
}
