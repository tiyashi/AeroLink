import { Link, useNavigate, useLocation } from 'react-router-dom';
import { clearSession, getUser, isLoggedIn } from '../lib/auth';

export default function Navbar() {
  const nav = useNavigate();
  const loc = useLocation();
  const user = getUser();
  const loggedIn = isLoggedIn();

  function logout() {
    clearSession();
    nav('/login');
  }

  const links = [
    { to: '/flights',    label: 'Flights'      },
    { to: '/bookings',   label: 'My Bookings'  },
    { to: '/checkin',    label: 'Check-In'     },
    { to: '/baggage',    label: 'Baggage'      },
    { to: '/operations', label: 'Flight Status'},
  ];

  return (
    <nav className="bg-white border-b border-slate-200 sticky top-0 z-50">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to="/" className="flex items-center gap-2 font-extrabold text-xl text-blue-700">
            <svg className="w-7 h-7" fill="currentColor" viewBox="0 0 24 24">
              <path d="M21 16v-2l-8-5V3.5a1.5 1.5 0 0 0-3 0V9l-8 5v2l8-2.5V19l-2 1.5V22l3.5-1 3.5 1v-1.5L13 19v-5.5l8 2.5z"/>
            </svg>
            AeroLink
          </Link>

          {/* Nav Links */}
          {loggedIn && (
            <div className="hidden md:flex items-center gap-1">
              {links.map(l => (
                <Link
                  key={l.to}
                  to={l.to}
                  className={`px-3 py-2 rounded-lg text-sm font-medium transition-colors ${
                    loc.pathname.startsWith(l.to)
                      ? 'bg-blue-50 text-blue-700'
                      : 'text-slate-600 hover:bg-slate-100'
                  }`}
                >
                  {l.label}
                </Link>
              ))}
            </div>
          )}

          {/* Auth */}
          <div className="flex items-center gap-3">
            {loggedIn ? (
              <>
                <span className="hidden sm:block text-sm text-slate-500">
                  Hi, <span className="font-semibold text-slate-800">{user?.name?.split(' ')[0] || user?.email}</span>
                  {user?.role === 'admin' && (
                    <span className="ml-2 badge bg-purple-100 text-purple-700">admin</span>
                  )}
                </span>
                <button onClick={logout} className="btn-secondary text-sm py-1.5 px-4">Sign out</button>
              </>
            ) : (
              <>
                <Link to="/login"    className="btn-secondary text-sm py-1.5 px-4">Sign in</Link>
                <Link to="/register" className="btn-primary  text-sm py-1.5 px-4">Register</Link>
              </>
            )}
          </div>
        </div>
      </div>
    </nav>
  );
}
