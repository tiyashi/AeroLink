import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../lib/api';
import { setSession } from '../lib/auth';

export default function Register() {
  const nav = useNavigate();
  const [form, setForm] = useState({ name:'', email:'', password:'', role:'passenger' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  const set = k => e => setForm(f => ({...f, [k]: e.target.value}));

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { data } = await authApi.register(form);
      setSession(data.accessToken, data.user);
      nav('/flights');
    } catch (err) {
      setError(err.response?.data?.error || 'Registration failed');
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-10">
      <div className="card w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">🚀</div>
          <h1 className="text-2xl font-bold">Create your account</h1>
          <p className="text-slate-500 text-sm mt-1">Join AeroLink and start flying smarter</p>
        </div>
        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 text-sm">{error}</div>}
          <div>
            <label className="label">Full name</label>
            <input className="input" required placeholder="Jane Smith" value={form.name} onChange={set('name')} />
          </div>
          <div>
            <label className="label">Email</label>
            <input type="email" className="input" required placeholder="jane@example.com" value={form.email} onChange={set('email')} />
          </div>
          <div>
            <label className="label">Password</label>
            <input type="password" className="input" required minLength={8} placeholder="Min 8 characters" value={form.password} onChange={set('password')} />
          </div>
          <div>
            <label className="label">Account type</label>
            <select className="input" value={form.role} onChange={set('role')}>
              <option value="passenger">Passenger</option>
              <option value="staff">Staff</option>
              <option value="admin">Admin</option>
            </select>
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Creating account…' : 'Create account'}
          </button>
        </form>
        <p className="text-center text-sm text-slate-500 mt-5">
          Already have an account? <Link to="/login" className="text-blue-600 font-medium hover:underline">Sign in</Link>
        </p>
      </div>
    </div>
  );
}
