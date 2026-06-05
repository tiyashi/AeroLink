import { BrowserRouter, Routes, Route, Navigate } from 'react-router-dom';
import { isLoggedIn } from './lib/auth';
import Navbar from './components/Navbar';
import Home       from './pages/Home';
import Login      from './pages/Login';
import Register   from './pages/Register';
import Flights    from './pages/Flights';
import Bookings   from './pages/Bookings';
import Checkin    from './pages/Checkin';
import Baggage    from './pages/Baggage';
import Operations from './pages/Operations';

function Protected({ children }) {
  return isLoggedIn() ? children : <Navigate to="/login" replace />;
}

export default function App() {
  return (
    <BrowserRouter>
      <div className="min-h-screen flex flex-col">
        <Navbar />
        <main className="flex-1">
          <Routes>
            <Route path="/"          element={<Home />} />
            <Route path="/login"     element={<Login />} />
            <Route path="/register"  element={<Register />} />
            <Route path="/operations" element={<Operations />} />
            <Route path="/flights"   element={<Protected><Flights /></Protected>} />
            <Route path="/bookings"  element={<Protected><Bookings /></Protected>} />
            <Route path="/checkin"   element={<Protected><Checkin /></Protected>} />
            <Route path="/baggage"   element={<Protected><Baggage /></Protected>} />
            <Route path="*"          element={<Navigate to="/" />} />
          </Routes>
        </main>
        <footer className="bg-white border-t border-slate-100 text-center text-xs text-slate-400 py-6">
          AeroLink · Cloud-Native Airline Platform · Built with AWS ECS, EventBridge, SQS
        </footer>
      </div>
    </BrowserRouter>
  );
}
