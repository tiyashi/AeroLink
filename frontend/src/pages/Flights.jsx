import { useState, useEffect } from 'react';
import { useNavigate } from 'react-router-dom';
import { flightsApi, bookingsApi } from '../lib/api';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';

export default function Flights() {
  const nav = useNavigate();
  const [flights, setFlights] = useState([]);
  const [loading, setLoading] = useState(true);
  const [booking, setBooking] = useState(null); // flight being booked
  const [bookForm, setBookForm] = useState({ cabinClass:'economy', passengerName:'', passportNumber:'' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');
  const [search, setSearch] = useState({ origin:'', destination:'' });

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try {
      const { data } = await flightsApi.search(search);
      setFlights(data.flights || []);
    } catch { setFlights([]); }
    setLoading(false);
  }

  async function handleBook(e) {
    e.preventDefault(); setError(''); setMsg('');
    try {
      const { data } = await bookingsApi.create({
        flightId: booking.id,
        cabinClass: bookForm.cabinClass,
        passengers: [{ name: bookForm.passengerName, passportNumber: bookForm.passportNumber }],
      });
      setMsg(`Booking confirmed! ID: ${data.booking.id}`);
      setBooking(null);
      load();
    } catch (err) { setError(err.response?.data?.error || 'Booking failed'); }
  }

  const fmtTime = t => new Date(t).toLocaleTimeString([], { hour:'2-digit', minute:'2-digit' });
  const fmtDate = t => new Date(t).toLocaleDateString([], { day:'numeric', month:'short' });

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <h1 className="text-3xl font-bold mb-2">Search Flights</h1>
      <p className="text-slate-500 mb-6">Find and book available flights</p>

      {/* Search bar */}
      <div className="card mb-6 flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1">
          <label className="label">Origin (IATA)</label>
          <input className="input" placeholder="e.g. LHR" value={search.origin} onChange={e => setSearch(s=>({...s,origin:e.target.value.toUpperCase()}))} />
        </div>
        <div className="flex-1">
          <label className="label">Destination (IATA)</label>
          <input className="input" placeholder="e.g. JFK" value={search.destination} onChange={e => setSearch(s=>({...s,destination:e.target.value.toUpperCase()}))} />
        </div>
        <button className="btn-primary" onClick={load}>Search</button>
        <button className="btn-secondary" onClick={() => { setSearch({origin:'',destination:''}); setTimeout(load,100); }}>Clear</button>
      </div>

      {msg && <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-3 mb-4 text-sm">{msg}</div>}

      {loading ? <div className="py-20"><Spinner /></div> : (
        <div className="space-y-4">
          {flights.length === 0 && <div className="text-center text-slate-500 py-20">No flights found.</div>}
          {flights.map(f => (
            <div key={f.id} className="card hover:shadow-md transition-shadow">
              <div className="flex flex-col md:flex-row md:items-center gap-4">
                {/* Route */}
                <div className="flex items-center gap-4 flex-1">
                  <div className="text-center">
                    <p className="text-2xl font-bold">{fmtTime(f.departureTime)}</p>
                    <p className="text-lg font-semibold text-blue-700">{f.origin}</p>
                    <p className="text-xs text-slate-400">{fmtDate(f.departureTime)}</p>
                  </div>
                  <div className="flex-1 text-center">
                    <div className="text-xs text-slate-400 mb-1">{f.flightNumber}</div>
                    <div className="flex items-center gap-1">
                      <div className="flex-1 h-px bg-slate-200"></div>
                      <span className="text-slate-300 text-lg">✈</span>
                      <div className="flex-1 h-px bg-slate-200"></div>
                    </div>
                    <div className="text-xs text-slate-400 mt-1">{f.airline}</div>
                  </div>
                  <div className="text-center">
                    <p className="text-2xl font-bold">{fmtTime(f.arrivalTime)}</p>
                    <p className="text-lg font-semibold text-blue-700">{f.destination}</p>
                    <p className="text-xs text-slate-400">{fmtDate(f.arrivalTime)}</p>
                  </div>
                </div>

                {/* Prices */}
                <div className="flex gap-4 flex-wrap">
                  {f.price && Object.entries(f.price).map(([cls, price]) => (
                    <div key={cls} className="text-center">
                      <p className="text-xs text-slate-400 capitalize">{cls}</p>
                      <p className="font-bold text-slate-900">${price}</p>
                    </div>
                  ))}
                </div>

                {/* Meta */}
                <div className="flex flex-col items-end gap-2 min-w-[120px]">
                  <StatusBadge status={f.status} />
                  <p className="text-xs text-slate-500">{f.availableSeats} seats left</p>
                  <button
                    disabled={f.availableSeats === 0 || f.status === 'cancelled' || f.status === 'fully_booked'}
                    onClick={() => { setBooking(f); setMsg(''); setError(''); }}
                    className="btn-primary text-sm py-1.5 px-4 disabled:opacity-40"
                  >
                    Book
                  </button>
                </div>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* Booking modal */}
      {booking && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="card w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Book Flight</h2>
              <button onClick={() => setBooking(null)} className="text-slate-400 hover:text-slate-700 text-2xl">×</button>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 mb-4 text-sm">
              <p className="font-semibold">{booking.flightNumber} · {booking.origin} → {booking.destination}</p>
              <p className="text-slate-500">{fmtDate(booking.departureTime)} at {fmtTime(booking.departureTime)}</p>
            </div>
            {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4 text-sm">{error}</div>}
            <form onSubmit={handleBook} className="space-y-4">
              <div>
                <label className="label">Cabin Class</label>
                <select className="input" value={bookForm.cabinClass} onChange={e => setBookForm(f=>({...f,cabinClass:e.target.value}))}>
                  <option value="economy">Economy — ${booking.price?.economy}</option>
                  <option value="business">Business — ${booking.price?.business}</option>
                  <option value="first">First — ${booking.price?.first}</option>
                </select>
              </div>
              <div>
                <label className="label">Passenger Name</label>
                <input required className="input" placeholder="Full name" value={bookForm.passengerName} onChange={e => setBookForm(f=>({...f,passengerName:e.target.value}))} />
              </div>
              <div>
                <label className="label">Passport Number</label>
                <input required className="input" placeholder="A1234567" value={bookForm.passportNumber} onChange={e => setBookForm(f=>({...f,passportNumber:e.target.value}))} />
              </div>
              <div className="flex gap-3">
                <button type="button" onClick={() => setBooking(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Confirm Booking</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
