import { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authApi } from '../lib/api';
import { setSession } from '../lib/auth';

export default function Login() {
  const nav = useNavigate();
  const [form, setForm] = useState({ email: '', password: '' });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  async function handleSubmit(e) {
    e.preventDefault();
    setLoading(true); setError('');
    try {
      const { data } = await authApi.login(form);
      setSession(data.accessToken, data.user);
      nav('/flights');
    } catch (err) {
      setError(err.response?.data?.error || 'Login failed');
    } finally { setLoading(false); }
  }

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4">
      <div className="card w-full max-w-md">
        <div className="text-center mb-8">
          <div className="text-4xl mb-2">✈️</div>
          <h1 className="text-2xl font-bold">Welcome back</h1>
          <p className="text-slate-500 text-sm mt-1">Sign in to your AeroLink account</p>
        </div>

        {/* Quick fill buttons */}
        <div className="flex gap-2 mb-5">
          <button onClick={() => setForm({ email:'admin@aerolink.com', password:'Admin123' })}
            className="flex-1 text-xs border border-slate-200 rounded-lg py-1.5 hover:bg-slate-50 font-medium text-slate-600">
            👤 Admin demo
          </button>
          <button onClick={() => setForm({ email:'john.doe@example.com', password:'Password123!' })}
            className="flex-1 text-xs border border-slate-200 rounded-lg py-1.5 hover:bg-slate-50 font-medium text-slate-600">
            👤 User demo
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {error && <div className="bg-red-50 text-red-700 border border-red-200 rounded-lg p-3 text-sm">{error}</div>}
          <div>
            <label className="label">Email</label>
            <input type="email" required className="input" placeholder="you@example.com"
              value={form.email} onChange={e => setForm(f => ({...f, email: e.target.value}))} />
          </div>
          <div>
            <label className="label">Password</label>
            <input type="password" required className="input" placeholder="••••••••"
              value={form.password} onChange={e => setForm(f => ({...f, password: e.target.value}))} />
          </div>
          <button type="submit" className="btn-primary w-full" disabled={loading}>
            {loading ? 'Signing in…' : 'Sign in'}
          </button>
        </form>
        <p className="text-center text-sm text-slate-500 mt-5">
          No account? <Link to="/register" className="text-blue-600 font-medium hover:underline">Register</Link>
        </p>
      </div>
    </div>
  );
}
