import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import api from '../api/mockApi.js';
import { useAuth } from '../context/AuthContext.jsx';
import RecordForm from '../components/RecordForm.jsx';
import { Empty, Icon, PageHead, Spinner } from '../components/ui.jsx';

export default function Appointments() {
  const { user } = useAuth();
  const isDoctor = user.role === 'doctor';
  const [list, setList] = useState(null);
  const [prescribe, setPrescribe] = useState(null);
  const load = useCallback(() => api.get('/appointments').then((r) => setList(r.data)), []);
  useEffect(() => { load(); }, [load]);

  const update = async (id, status) => {
    await api.patch(`/appointments/${id}`, { status });
    load();
  };

  if (!list) return <Spinner />;
  return (
    <>
      <PageHead title="Appointments" sub={isDoctor ? 'Confirm requests and write prescriptions.' : 'Your upcoming and past visits.'}>
        {!isDoctor && <Link to="/doctors" className="btn primary"><Icon name="plus" size={18} /> Book new</Link>}
      </PageHead>
      {!list.length ? (
        <Empty icon="calendar" title="No appointments yet" text={isDoctor ? 'Patient requests will show up here.' : 'Find a doctor and book your first visit.'}>
          {!isDoctor && <Link to="/doctors" className="btn primary">Find a doctor</Link>}
        </Empty>
      ) : (
        <div className="list">
          {list.map((a) => {
            const who = isDoctor ? a.patient : a.doctor;
            return (
              <div className="card apt" key={a._id}>
                <div className="row tight nowrap">
                  <span className="avatar">{who.name?.replace('Dr. ', '')[0]}</span>
                  <div>
                    <b>{who.name}</b>
                    <div className="muted tiny">{isDoctor ? 'Patient' : who.specialty} · {a.reason}</div>
                    <div className="tiny"><Icon name="clock" size={13} /> {a.date} at {a.time}</div>
                  </div>
                </div>
                <div className="row">
                  <span className={`status ${a.status}`}>{a.status}</span>
                  {isDoctor && a.status === 'pending' && <button className="btn primary sm" onClick={() => update(a._id, 'confirmed')}>Confirm</button>}
                  {isDoctor && ['confirmed', 'completed'].includes(a.status) && <button className="btn ghost sm" onClick={() => setPrescribe({ id: a.patientId, name: a.patient.name })}><Icon name="pill" size={16} /> Prescribe</button>}
                  {isDoctor && a.status === 'confirmed' && <button className="btn ghost sm" onClick={() => update(a._id, 'completed')}>Complete</button>}
                  {['pending', 'confirmed'].includes(a.status) && <button className="btn danger sm" onClick={() => update(a._id, 'cancelled')}>{isDoctor ? 'Decline' : 'Cancel'}</button>}
                </div>
              </div>
            );
          })}
        </div>
      )}
      {prescribe && <RecordForm patient={prescribe} onClose={() => setPrescribe(null)} onSaved={() => setPrescribe(null)} />}
    </>
  );
}
