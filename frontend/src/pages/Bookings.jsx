import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { bookingsApi, paymentsApi } from '../lib/api';
import Spinner from '../components/Spinner';
import StatusBadge from '../components/StatusBadge';

export default function Bookings() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [paying, setPaying] = useState(null);
  const [payForm, setPayForm] = useState({ cardNumber:'4111111111111111', cardHolderName:'', expiryMonth:'12', expiryYear:'2028', cvv:'123' });
  const [msg, setMsg] = useState('');
  const [error, setError] = useState('');

  useEffect(() => { load(); }, []);

  async function load() {
    setLoading(true);
    try { const { data } = await bookingsApi.getAll(); setBookings(data.bookings || []); }
    catch { setBookings([]); }
    setLoading(false);
  }

  async function cancel(id) {
    if (!confirm('Cancel this booking?')) return;
    try { await bookingsApi.cancel(id); load(); }
    catch (err) { alert(err.response?.data?.error || 'Cancel failed'); }
  }

  async function handlePay(e) {
    e.preventDefault(); setError(''); setMsg('');
    try {
      const { data } = await paymentsApi.charge({
        bookingId: paying.id, amount: paying.totalAmount, currency: paying.currency,
        paymentMethod: { type: 'card', ...payForm },
      });
      setMsg(`Payment successful! Transaction: ${data.transactionId}`);
      setPaying(null); load();
    } catch (err) { setError(err.response?.data?.error || 'Payment failed'); }
  }

  const fmtDate = t => new Date(t).toLocaleDateString([], { day:'numeric', month:'short', year:'numeric' });

  return (
    <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-3xl font-bold">My Bookings</h1>
          <p className="text-slate-500 mt-1">Manage your flights</p>
        </div>
        <Link to="/flights" className="btn-primary">+ New Booking</Link>
      </div>

      {msg && <div className="bg-green-50 border border-green-200 text-green-800 rounded-lg p-3 mb-4 text-sm">{msg}</div>}

      {loading ? <div className="py-20"><Spinner /></div> : (
        <>
          {bookings.length === 0 && (
            <div className="text-center py-20">
              <div className="text-6xl mb-4">🎫</div>
              <p className="text-slate-500">No bookings yet. <Link to="/flights" className="text-blue-600 underline">Search flights</Link></p>
            </div>
          )}
          <div className="space-y-4">
            {bookings.map(b => (
              <div key={b.id} className="card">
                <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                  <div>
                    <div className="flex items-center gap-3 mb-2">
                      <span className="font-mono text-sm bg-slate-100 px-2 py-0.5 rounded">{b.id}</span>
                      <StatusBadge status={b.status} />
                    </div>
                    <p className="font-semibold text-lg">{b.origin} → {b.destination}</p>
                    <p className="text-slate-500 text-sm">{b.flightNumber} · {fmtDate(b.departureTime)}</p>
                    <p className="text-sm text-slate-500 mt-1">{b.passengers?.length} passenger{b.passengers?.length !== 1 ? 's' : ''} · {b.cabinClass} · <span className="font-semibold text-slate-700">${b.totalAmount}</span></p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    {b.status === 'confirmed' && (
                      <>
                        <button onClick={() => { setPaying(b); setError(''); setMsg(''); }}
                          className="btn-primary text-sm py-1.5 px-4">💳 Pay</button>
                        <Link to={`/checkin?bookingId=${b.id}&flightId=${b.flightId}`}
                          className="btn-secondary text-sm py-1.5 px-4">🛂 Check-in</Link>
                        <Link to={`/baggage?bookingId=${b.id}`}
                          className="btn-secondary text-sm py-1.5 px-4">🧳 Baggage</Link>
                        <button onClick={() => cancel(b.id)} className="btn-secondary text-sm py-1.5 px-4 text-red-600 border-red-200">Cancel</button>
                      </>
                    )}
                    {b.status === 'cancelled' && <span className="text-sm text-slate-400">Cancelled {b.cancelledAt ? fmtDate(b.cancelledAt) : ''}</span>}
                  </div>
                </div>
              </div>
            ))}
          </div>
        </>
      )}

      {/* Payment modal */}
      {paying && (
        <div className="fixed inset-0 bg-black/50 flex items-center justify-center z-50 px-4">
          <div className="card w-full max-w-md">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold">Complete Payment</h2>
              <button onClick={() => setPaying(null)} className="text-slate-400 hover:text-slate-700 text-2xl">×</button>
            </div>
            <div className="bg-blue-50 rounded-lg p-3 mb-4 text-sm">
              <p className="font-semibold">{paying.flightNumber} · {paying.origin} → {paying.destination}</p>
              <p className="text-slate-500">Total: <span className="text-slate-900 font-bold">${paying.totalAmount} {paying.currency}</span></p>
            </div>
            {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 mb-4 text-sm">{error}</div>}
            <form onSubmit={handlePay} className="space-y-3">
              <div>
                <label className="label">Cardholder Name</label>
                <input required className="input" placeholder="Jane Smith" value={payForm.cardHolderName}
                  onChange={e => setPayForm(f=>({...f,cardHolderName:e.target.value}))} />
              </div>
              <div>
                <label className="label">Card Number</label>
                <input required className="input font-mono" placeholder="4111 1111 1111 1111" value={payForm.cardNumber}
                  onChange={e => setPayForm(f=>({...f,cardNumber:e.target.value.replace(/\s/g,'')}))} />
              </div>
              <div className="flex gap-3">
                <div className="flex-1">
                  <label className="label">Expiry MM / YYYY</label>
                  <div className="flex gap-2">
                    <input required className="input" placeholder="MM" maxLength={2} value={payForm.expiryMonth}
                      onChange={e => setPayForm(f=>({...f,expiryMonth:e.target.value}))} />
                    <input required className="input" placeholder="YYYY" maxLength={4} value={payForm.expiryYear}
                      onChange={e => setPayForm(f=>({...f,expiryYear:e.target.value}))} />
                  </div>
                </div>
                <div className="w-24">
                  <label className="label">CVV</label>
                  <input required className="input" placeholder="123" maxLength={4} value={payForm.cvv}
                    onChange={e => setPayForm(f=>({...f,cvv:e.target.value}))} />
                </div>
              </div>
              <p className="text-xs text-slate-400">🔒 Secured with PCI DSS-compliant encryption. Test card: 4111 1111 1111 1111</p>
              <div className="flex gap-3 pt-2">
                <button type="button" onClick={() => setPaying(null)} className="btn-secondary flex-1">Cancel</button>
                <button type="submit" className="btn-primary flex-1">Pay ${paying.totalAmount}</button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
