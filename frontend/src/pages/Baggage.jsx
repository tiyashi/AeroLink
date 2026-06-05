import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { baggageApi } from '../lib/api';
import StatusBadge from '../components/StatusBadge';

export default function Baggage() {
  const [sp] = useSearchParams();
  const [form, setForm] = useState({
    bookingId: sp.get('bookingId') || '',
    flightId: '', passengerName: '',
    weight: '', baggageType: 'checked',
  });
  const [registered, setRegistered] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [trackTag, setTrackTag] = useState('');
  const [trackResult, setTrackResult] = useState(null);
  const [bookingBaggage, setBookingBaggage] = useState(null);
  const [lookupId, setLookupId] = useState('');

  async function handleRegister(e) {
    e.preventDefault(); setError(''); setRegistered(null);
    setLoading(true);
    try {
      const { data } = await baggageApi.register({
        bookingId: form.bookingId, flightId: form.flightId,
        passengerName: form.passengerName, weight: parseFloat(form.weight),
        baggageType: form.baggageType,
      });
      setRegistered(data.baggage);
    } catch (err) { setError(err.response?.data?.error || 'Registration failed'); }
    setLoading(false);
  }

  async function track() {
    try { const { data } = await baggageApi.track(trackTag); setTrackResult(data.baggage); }
    catch (err) { alert(err.response?.data?.error || 'Not found'); }
  }

  async function lookupByBooking() {
    try { const { data } = await baggageApi.getByBooking(lookupId); setBookingBaggage(data.baggage || []); }
    catch (err) { alert(err.response?.data?.error || 'Not found'); }
  }

  return (
    <div className="max-w-6xl mx-auto px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold mb-2">Baggage</h1>
      <p className="text-slate-500 mb-8">Register and track your baggage in real time</p>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Register */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Register Baggage</h2>
          {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4 text-sm">{error}</div>}
          {registered ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                <div className="text-4xl mb-2">🏷️</div>
                <p className="font-bold text-green-800">Baggage Registered!</p>
                <p className="text-2xl font-mono font-extrabold text-green-700 mt-2">{registered.baggageTag}</p>
                <p className="text-sm text-green-600">Keep this tag for tracking</p>
              </div>
              <div className="text-sm space-y-1">
                <p><span className="text-slate-500">Type:</span> {registered.baggageType}</p>
                <p><span className="text-slate-500">Weight:</span> {registered.weight} kg</p>
                <p><span className="text-slate-500">Status:</span> <StatusBadge status={registered.status} /></p>
              </div>
              <button onClick={() => setRegistered(null)} className="btn-secondary w-full">Register Another</button>
            </div>
          ) : (
            <form onSubmit={handleRegister} className="space-y-4">
              {[
                { label:'Booking ID', key:'bookingId', placeholder:'BK-XXXXXXXX', mono:true },
                { label:'Flight ID',  key:'flightId',  placeholder:'FL-001' },
                { label:'Passenger Name', key:'passengerName', placeholder:'Full name' },
              ].map(({ label, key, placeholder, mono }) => (
                <div key={key}>
                  <label className="label">{label}</label>
                  <input required className={`input ${mono ? 'font-mono' : ''}`} placeholder={placeholder}
                    value={form[key]} onChange={e => setForm(f=>({...f,[key]:e.target.value}))} />
                </div>
              ))}
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="label">Weight (kg)</label>
                  <input required type="number" min="0.5" max="50" step="0.5" className="input"
                    value={form.weight} onChange={e => setForm(f=>({...f,weight:e.target.value}))} />
                </div>
                <div className="flex-1">
                  <label className="label">Type</label>
                  <select className="input" value={form.baggageType} onChange={e => setForm(f=>({...f,baggageType:e.target.value}))}>
                    <option value="checked">Checked</option>
                    <option value="cabin">Cabin</option>
                    <option value="sports">Sports</option>
                    <option value="fragile">Fragile</option>
                  </select>
                </div>
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Registering…' : 'Register Baggage'}
              </button>
            </form>
          )}
        </div>

        {/* Track + Lookup */}
        <div className="space-y-6">
          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Track by Tag</h2>
            <div className="flex gap-2 mb-4">
              <input className="input flex-1 font-mono" placeholder="e.g. BAG-XXXXX"
                value={trackTag} onChange={e => setTrackTag(e.target.value)} />
              <button className="btn-primary" onClick={track}>Track</button>
            </div>
            {trackResult && (
              <div className="bg-slate-50 rounded-xl p-4 space-y-2 text-sm">
                <div className="flex justify-between"><span className="text-slate-500">Tag</span><span className="font-mono font-bold">{trackResult.baggageTag}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Status</span><StatusBadge status={trackResult.status} /></div>
                <div className="flex justify-between"><span className="text-slate-500">Location</span><span className="font-medium">{trackResult.currentLocation || '—'}</span></div>
                <div className="flex justify-between"><span className="text-slate-500">Weight</span><span>{trackResult.weight} kg</span></div>
                {trackResult.trackingHistory?.slice(-3).map((h, i) => (
                  <div key={i} className="bg-white border border-slate-200 rounded-lg p-2 text-xs">
                    <span className="font-medium">{h.status}</span> · {h.location} · {new Date(h.timestamp).toLocaleTimeString()}
                  </div>
                ))}
              </div>
            )}
          </div>

          <div className="card">
            <h2 className="text-lg font-semibold mb-4">Baggage by Booking</h2>
            <div className="flex gap-2 mb-4">
              <input className="input flex-1 font-mono" placeholder="Booking ID"
                value={lookupId} onChange={e => setLookupId(e.target.value)} />
              <button className="btn-primary" onClick={lookupByBooking}>Lookup</button>
            </div>
            {bookingBaggage && (
              <div className="space-y-2">
                {bookingBaggage.length === 0 && <p className="text-sm text-slate-500">No baggage registered.</p>}
                {bookingBaggage.map(b => (
                  <div key={b.id} className="bg-slate-50 rounded-lg p-3 text-sm flex justify-between items-center">
                    <div>
                      <p className="font-mono font-bold">{b.baggageTag}</p>
                      <p className="text-slate-500">{b.weight}kg · {b.baggageType}</p>
                    </div>
                    <StatusBadge status={b.status} />
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
