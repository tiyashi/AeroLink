import { Link } from 'react-router-dom';
import { isLoggedIn } from '../lib/auth';

const features = [
  { icon: '✈️', title: 'Flight Search',    desc: 'Search real-time availability across all routes and cabin classes.' },
  { icon: '🎫', title: 'Easy Booking',     desc: 'Book in seconds. Manage, modify or cancel any time.' },
  { icon: '🛂', title: 'Online Check-In',  desc: 'Check in from anywhere and select your preferred seat.' },
  { icon: '🧳', title: 'Baggage Tracking', desc: 'Real-time baggage status from drop-off to carousel.' },
  { icon: '📡', title: 'Live Flight Status',desc: 'Live departure/arrival boards, gate changes and delays.' },
  { icon: '🔒', title: 'Secure Payments',  desc: 'PCI DSS-compliant card processing with instant refunds.' },
];

export default function Home() {
  const loggedIn = isLoggedIn();

  return (
    <div>
      {/* Hero */}
      <div className="relative overflow-hidden bg-gradient-to-br from-blue-900 via-blue-800 to-blue-600 text-white">
        <div className="absolute inset-0 opacity-10">
          <svg viewBox="0 0 800 400" className="w-full h-full"><circle cx="700" cy="50" r="300" fill="white"/></svg>
        </div>
        <div className="relative max-w-7xl mx-auto px-4 py-24 sm:px-6 lg:px-8 text-center">
          <div className="inline-flex items-center gap-2 bg-white/10 border border-white/20 rounded-full px-4 py-1.5 text-sm mb-6 font-medium">
            <span className="w-2 h-2 rounded-full bg-green-400 animate-pulse"></span>
            Live on AWS ECS Fargate · 7 microservices
          </div>
          <h1 className="text-5xl sm:text-6xl font-extrabold tracking-tight mb-6">
            Fly smarter with <span className="text-blue-300">AeroLink</span>
          </h1>
          <p className="text-xl text-blue-100 max-w-2xl mx-auto mb-10">
            A cloud-native airline platform built on microservices, event-driven architecture and real-time data synchronisation.
          </p>
          <div className="flex flex-col sm:flex-row gap-4 justify-center">
            {loggedIn ? (
              <>
                <Link to="/flights"  className="btn-primary bg-white text-blue-700 hover:bg-blue-50 text-base px-8 py-3">Search Flights</Link>
                <Link to="/bookings" className="btn-secondary border-white/40 text-white hover:bg-white/10 text-base px-8 py-3">My Bookings</Link>
              </>
            ) : (
              <>
                <Link to="/register" className="btn-primary bg-white text-blue-700 hover:bg-blue-50 text-base px-8 py-3">Get Started</Link>
                <Link to="/login"    className="btn-secondary border-white/40 text-white hover:bg-white/10 text-base px-8 py-3">Sign In</Link>
              </>
            )}
          </div>
        </div>
      </div>

      {/* Features */}
      <div className="max-w-7xl mx-auto px-4 py-20 sm:px-6 lg:px-8">
        <h2 className="text-3xl font-bold text-center text-slate-900 mb-3">Everything you need, in one place</h2>
        <p className="text-center text-slate-500 mb-12">End-to-end airline operations powered by a distributed microservices backend.</p>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
          {features.map(f => (
            <div key={f.title} className="card hover:shadow-md transition-shadow">
              <div className="text-4xl mb-4">{f.icon}</div>
              <h3 className="text-lg font-semibold mb-2">{f.title}</h3>
              <p className="text-slate-500 text-sm">{f.desc}</p>
            </div>
          ))}
        </div>
      </div>

      {/* Architecture banner */}
      <div className="bg-slate-900 text-white py-16">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center">
          <h2 className="text-2xl font-bold mb-4">Cloud-Native Architecture</h2>
          <p className="text-slate-400 mb-8 max-w-xl mx-auto">
            AeroLink runs 7 independent microservices on AWS ECS Fargate, communicating via EventBridge and SQS for real-time synchronisation.
          </p>
          <div className="flex flex-wrap justify-center gap-3 text-sm">
            {['AWS ECS Fargate','EventBridge','SQS','CloudWatch','X-Ray','ECR','Cloud Map'].map(t => (
              <span key={t} className="bg-slate-800 border border-slate-700 rounded-full px-4 py-1.5 font-medium">{t}</span>
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}
