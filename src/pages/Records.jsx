import { useCallback, useEffect, useState } from 'react';
import api from '../api/mockApi.js';
import { deleteFile, getFile } from '../api/files.js';
import { useAuth } from '../context/AuthContext.jsx';
import RecordForm from '../components/RecordForm.jsx';
import { Empty, Icon, PageHead, Spinner } from '../components/ui.jsx';

const TYPES = [['', 'All'], ['prescription', 'Prescriptions'], ['report', 'Reports'], ['lab', 'Lab tests'], ['other', 'Other']];
const ICON = { prescription: 'pill', report: 'file', lab: 'pulse', other: 'file' };

export default function Records() {
  const { user } = useAuth();
  const isDoctor = user.role === 'doctor';
  const [list, setList] = useState(null);
  const [type, setType] = useState('');
  const [adding, setAdding] = useState(false);

  const load = useCallback(() => api.get('/records').then((r) => setList(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const open = async (r) => {
    const blob = await getFile(r._id);
    if (!blob) return alert('This file is stored on another device or browser, so it is not available here.');
    const url = URL.createObjectURL(blob);
    window.open(url, '_blank');
    setTimeout(() => URL.revokeObjectURL(url), 60000);
  };

  const remove = async (r) => {
    if (!confirm(`Delete "${r.title}"?`)) return;
    await api.delete(`/records/${r._id}`);
    if (r.hasFile) await deleteFile(r._id);
    load();
  };

  if (!list) return <Spinner />;
  const shown = type ? list.filter((r) => r.type === type) : list;

  return (
    <>
      <PageHead title={isDoctor ? 'Prescriptions' : 'Health records'} sub={isDoctor ? 'Prescriptions you have written. Create new ones from an appointment.' : 'Prescriptions, reports and lab tests, stored privately in this browser.'}>
        {!isDoctor && <button className="btn primary" onClick={() => setAdding(true)}><Icon name="plus" size={18} /> Add record</button>}
      </PageHead>

      {!isDoctor && (
        <div className="chips scroll">
          {TYPES.map(([v, l]) => <button key={v} className={`chip ${type === v ? 'active' : ''}`} onClick={() => setType(v)}>{l}</button>)}
        </div>
      )}

      {!shown.length ? (
        <Empty icon="file" title="Nothing here yet" text={isDoctor ? 'Open an appointment and tap "Prescribe".' : 'Upload a prescription or report to keep it handy.'}>
          {!isDoctor && <button className="btn primary" onClick={() => setAdding(true)}>Add your first record</button>}
        </Empty>
      ) : (
        <div className="grid g2">
          {shown.map((r) => (
            <div className="card rec" key={r._id}>
              <div className="row between nowrap">
                <div className="row tight nowrap">
                  <span className={`rec-ico ${r.type}`}><Icon name={ICON[r.type]} /></span>
                  <div>
                    <b>{r.title}</b>
                    <div className="tiny muted">{r.date} · {isDoctor ? `For ${r.patientName}` : r.authorRole === 'doctor' ? r.authorName : r.doctorName || 'Uploaded by you'}</div>
                  </div>
                </div>
                <span className={`tag ${r.type}`}>{r.type}</span>
              </div>
              {r.medicines?.length > 0 && (
                <ul className="medlist">
                  {r.medicines.map((m, i) => <li key={i}><Icon name="pill" size={14} /> <b>{m.name}</b> {m.dose} · {m.freq} · {m.days}d</li>)}
                </ul>
              )}
              {r.notes && <p className="muted notes">{r.notes}</p>}
              <div className="row">
                {r.hasFile && <button className="btn ghost sm" onClick={() => open(r)}><Icon name="file" size={16} /> View file</button>}
                {r.authorId === user._id && <button className="btn danger sm" onClick={() => remove(r)}><Icon name="trash" size={16} /> Delete</button>}
              </div>
            </div>
          ))}
        </div>
      )}
      {adding && <RecordForm onClose={() => setAdding(false)} onSaved={() => { setAdding(false); load(); }} />}
    </>
  );
}
