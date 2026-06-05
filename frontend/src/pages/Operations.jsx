import { useState, useEffect } from 'react';
import { opsApi } from '../lib/api';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';
import { getUser } from '../lib/auth';

export default function Operations() {
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('');
  const [updating, setUpdating] = useState(null);
  const [updateForm, setUpdateForm] = useState({ status:'delayed', delayMinutes:'', delayReason:'', departureGate:'' });
  const user = getUser();
  const canUpdate = ['admin','staff'].includes(user?.role);

  useEffect(() => { load(); }, [filter]);

  async function load() {
    setLoading(true);
    try { const { data } = await opsApi.getFlights(filter ? { status: filter } : {}); setFlights(data.flights || []); }
    catch { setFlights([]); }
    setLoading(false);
  }

  async function handleUpdate(e) {
    e.preventDefault();
    try {
      await opsApi.updateStatus(updating.id, { ...updateForm, delayMinutes: updateForm.delayMinutes ? parseInt(updateForm.delayMinutes) : undefined });
      setUpdating(null); load();
    } catch (err) { alert(err.response?.data?.error || 'Update failed'); }
  }

  const fmtTime = t => new Date(t).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });

  const STATUS_OPTS = ['scheduled','boarding','departed','in_flight','landed','arrived','delayed','cancelled','diverted'];

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">Flight Status</h1>
          <p className="text-slate-500 mt-1">Live departure and arrival information</p>
        </div>
        <button onClick={load} className="btn-secondary text-sm">↻ Refresh</button>
      </div>

      {/* Filter tabs */}
      <div className="flex gap-2 flex-wrap mb-6">
        {['', 'delayed','boarding','in_flight','cancelled'].map(s => (
          <button key={s} onClick={() => setFilter(s)}
            className={`px-4 py-1.5 rounded-full text-sm font-medium border transition-colors ${filter === s ? 'bg-blue-600 text-white border-blue-600' : 'border-slate-300 text-slate-600 hover:bg-slate-50'}`}>
            {s || 'All flights'}
          </button>
        ))}
      </div>

      {loading ? <div className="py-20"><Spinner /></div> : (
        <div className="space-y-3">
          {flights.length === 0 && <div className="text-center text-slate-500 py-20">No flights found.</div>}
          {flights.map(f => (
            <div key={f.id} className={`card ${f.status === 'delayed' ? 'border-orange-200' : f.status === 'cancelled' ? 'border-red-200' : ''}`}>
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                <div className="flex-1">
                  <div className="flex items-center gap-3 mb-1">
                    <span className="font-bold text-lg">{f.flightNumber}</span>
                    <StatusBadge status={f.status} />
                    {f.delayMinutes > 0 && <span className="badge bg-orange-100 text-orange-700">+{f.delayMinutes}min</span>}
                  </div>
                  <div className="flex items-center gap-3 text-slate-700">
                    <span className="font-semibold">{f.origin}</span>
                    <span className="text-slate-400">→</span>
                    <span className="font-semibold">{f.destination}</span>
                  </div>
                  <div className="flex gap-4 text-sm text-slate-500 mt-1">
                    <span>Dep: <span className="font-medium text-slate-700">{fmtTime(f.scheduledDeparture)}</span>
                      {f.estimatedDeparture && f.estimatedDeparture !== f.scheduledDeparture && (
                        <span className="text-orange-600 ml-1">→ {fmtTime(f.estimatedDeparture)}</span>
                      )}
                    </span>
                    {f.departureGate && <span>Gate: <span className="font-medium text-slate-700">{f.departureGate}</span></span>}
                    {f.departureTerminal && <span>Terminal: {f.departureTerminal}</span>}
                  </div>
                  {f.delayReason && <p className="text-sm text-orange-700 mt-1">Reason: {f.delayReason}</p>}
                </div>
                {canUpdate && (
                  <button onClick={() => { setUpdating(f); setUpdateForm({ status:'delayed', delayMinutes:'', delayReason:'', departureGate:'' }); }}
                    className="btn-secondary text-sm py-1.5 px-4">Update Status</button>
                )}
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Update modal — staff/admin only */}
      {updating && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="card w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Update {updating.flightNumber}</h2>
              <button onClick={() => setUpdating(null)} className="text-slate-400 hover:text-slate-700 text-2xl">×</button>
            </div>
            <form onSubmit={handleUpdate} className="space-y-4">
              <div>
                <label className="label">New Status</label>
                <select className="input" value={updateForm.status} onChange={e => setUpdateForm(f=>({...f,status:e.target.value}))}>
                  {STATUS_OPTS.map(s => <option key={s} value={s}>{s}</option>)}
                </select>
              </div>
              {updateForm.status === 'delayed' && <>
                <div>
                  <label className="label">Delay (minutes)</label>
                  <input type="number" className="input" placeholder="e.g. 45"
                    value={updateForm.delayMinutes} onChange={e => setUpdateForm(f=>({...f,delayMinutes:e.target.value}))} />
                </div>
                <div>
                  <label className="label">Reason</label>
                  <input className="input" placeholder="Technical issue, weather…"
                    value={updateForm.delayReason} onChange={e => setUpdateForm(f=>({...f,delayReason:e.target.value}))} />
                </div>
              </>}
              <div>
                <label className="label">Departure Gate</label>
                <input className="input" placeholder="e.g. B12"
                  value={updateForm.departureGate} onChange={e => setUpdateForm(f=>({...f,departureGate:e.target.value}))} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setUpdating(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Update</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
