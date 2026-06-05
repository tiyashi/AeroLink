import { useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { checkinApi } from '../lib/api';
import StatusBadge from '../components/StatusBadge';

export default function Checkin() {
  const [sp] = useSearchParams();
  const [form, setForm] = useState({
    bookingId: sp.get('bookingId') || '',
    flightId:  sp.get('flightId')  || '',
    passengerName: '',
    passportNumber: '',
    seatNumber: '',
  });
  const [result, setResult] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [statusBookingId, setStatusBookingId] = useState('');
  const [statusResult, setStatusResult] = useState(null);

  async function handleCheckin(e) {
    e.preventDefault(); setError(''); setResult(null);
    setLoading(true);
    try {
      const { data } = await checkinApi.doCheckin({
        bookingId: form.bookingId,
        flightId:  form.flightId,
        passengers: [{ name: form.passengerName, passportNumber: form.passportNumber, seatNumber: form.seatNumber || undefined }],
      });
      setResult(data.checkin);
    } catch (err) { setError(err.response?.data?.error || 'Check-in failed'); }
    setLoading(false);
  }

  async function checkStatus() {
    try {
      const { data } = await checkinApi.getStatus(statusBookingId);
      setStatusResult(data);
    } catch (err) { alert(err.response?.data?.error || 'Not found'); }
  }

  return (
    <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6">
      <h1 className="text-3xl font-bold mb-2">Online Check-In</h1>
      <p className="text-slate-500 mb-8">Check in for your flight and get your boarding pass</p>

      <div className="grid md:grid-cols-2 gap-6">
        {/* Check-in form */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Check-In</h2>
          {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4 text-sm">{error}</div>}
          {result ? (
            <div className="space-y-4">
              <div className="bg-green-50 border border-green-200 rounded-xl p-4 text-center">
                <div className="text-4xl mb-2">✅</div>
                <p className="font-bold text-green-800">Check-in Successful!</p>
                <p className="text-sm text-green-700">Check-in ID: {result.id}</p>
              </div>
              {result.boardingPasses?.map((bp, i) => (
                <div key={i} className="border-2 border-dashed border-blue-200 rounded-xl p-4 bg-blue-50">
                  <div className="flex justify-between items-start">
                    <div>
                      <p className="font-bold text-blue-900">{bp.passengerName}</p>
                      <p className="text-sm text-blue-700">Passport: {bp.passportNumber}</p>
                    </div>
                    <div className="text-right">
                      <p className="text-2xl font-extrabold text-blue-700">{bp.seatNumber}</p>
                      <p className="text-xs text-blue-500">Group {bp.boardingGroup}</p>
                    </div>
                  </div>
                  <div className="mt-3 pt-3 border-t border-blue-200 text-xs text-blue-600">
                    Boarding Pass: <span className="font-mono font-bold">{bp.boardingPassNumber}</span>
                  </div>
                </div>
              ))}
              <button onClick={() => setResult(null)} className="btn-secondary w-full">New Check-In</button>
            </div>
          ) : (
            <form onSubmit={handleCheckin} className="space-y-4">
              <div>
                <label className="label">Booking ID</label>
                <input required className="input font-mono" placeholder="BK-XXXXXXXX"
                  value={form.bookingId} onChange={e => setForm(f=>({...f,bookingId:e.target.value}))} />
              </div>
              <div>
                <label className="label">Flight ID</label>
                <input required className="input" placeholder="FL-001"
                  value={form.flightId} onChange={e => setForm(f=>({...f,flightId:e.target.value}))} />
              </div>
              <div>
                <label className="label">Passenger Name</label>
                <input required className="input" placeholder="Full name"
                  value={form.passengerName} onChange={e => setForm(f=>({...f,passengerName:e.target.value}))} />
              </div>
              <div>
                <label className="label">Passport Number</label>
                <input required className="input" placeholder="A1234567"
                  value={form.passportNumber} onChange={e => setForm(f=>({...f,passportNumber:e.target.value}))} />
              </div>
              <div>
                <label className="label">Seat Preference <span className="text-slate-400 font-normal">(optional)</span></label>
                <input className="input" placeholder="e.g. 14A — leave blank for auto"
                  value={form.seatNumber} onChange={e => setForm(f=>({...f,seatNumber:e.target.value}))} />
              </div>
              <button type="submit" className="btn-primary w-full" disabled={loading}>
                {loading ? 'Processing…' : 'Check In'}
              </button>
            </form>
          )}
        </div>

        {/* Status lookup */}
        <div className="card">
          <h2 className="text-lg font-semibold mb-4">Check-In Status</h2>
          <div className="flex gap-2 mb-4">
            <input className="input flex-1 font-mono" placeholder="Booking ID"
              value={statusBookingId} onChange={e => setStatusBookingId(e.target.value)} />
            <button className="btn-primary" onClick={checkStatus}>Lookup</button>
          </div>
          {statusResult && (
            <div className="space-y-3">
              <div className="flex items-center gap-3">
                <StatusBadge status={statusResult.status} />
                <span className="text-sm text-slate-500">ID: {statusResult.id}</span>
              </div>
              {statusResult.boardingPasses?.map((bp, i) => (
                <div key={i} className="bg-slate-50 rounded-lg p-3 text-sm">
                  <p className="font-medium">{bp.passengerName} — Seat <span className="font-bold text-blue-700">{bp.seatNumber}</span></p>
                  <p className="text-slate-500 font-mono text-xs">{bp.boardingPassNumber}</p>
                </div>
              ))}
              {statusResult.alerts?.map((a, i) => (
                <div key={i} className="bg-amber-50 border border-amber-200 rounded-lg p-3 text-sm text-amber-800">
                  ⚠️ {a.message}
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
