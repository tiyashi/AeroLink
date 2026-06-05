import axios from 'axios';

const API_BASE = import.meta.env.VITE_API_URL || 'http://54.226.74.239:3000';

const api = axios.create({ baseURL: API_BASE, timeout: 15000 });

// Attach JWT token on every request
api.interceptors.request.use(cfg => {
  const token = localStorage.getItem('token');
  if (token) cfg.headers.Authorization = `Bearer ${token}`;
  return cfg;
});

// Auto-logout on 401
api.interceptors.response.use(
  res => res,
  err => {
    if (err.response?.status === 401) {
      localStorage.removeItem('token');
      localStorage.removeItem('user');
      window.location.href = '/login';
    }
    return Promise.reject(err);
  }
);

// ---------- Auth ----------
export const authApi = {
  register: (data)  => api.post('/api/auth/register', data),
  login:    (data)  => api.post('/api/auth/login', data),
  profile:  ()      => api.get('/api/auth/profile'),
};

// ---------- Flights ----------
export const flightsApi = {
  search:  (params) => api.get('/api/flights/search', { params }),
  getAll:  ()       => api.get('/api/flights'),
  getById: (id)     => api.get(`/api/flights/${id}`),
};

// ---------- Bookings ----------
export const bookingsApi = {
  create: (data) => api.post('/api/bookings', data),
  getAll: ()     => api.get('/api/bookings'),
  getById:(id)   => api.get(`/api/bookings/${id}`),
  cancel: (id)   => api.patch(`/api/bookings/${id}/cancel`),
};

// ---------- Check-in ----------
export const checkinApi = {
  doCheckin: (data)     => api.post('/api/checkin', data),
  getStatus: (bookingId)=> api.get(`/api/checkin/${bookingId}`),
};

// ---------- Baggage ----------
export const baggageApi = {
  register:   (data)     => api.post('/api/baggage/register', data),
  getByBooking:(bookingId)=> api.get(`/api/baggage/booking/${bookingId}`),
  track:      (tag)      => api.get(`/api/baggage/track/${tag}`),
};

// ---------- Flight Operations ----------
export const opsApi = {
  getFlights:     (params) => api.get('/api/operations/flights', { params }),
  getById:        (id)     => api.get(`/api/operations/flights/${id}`),
  getDepartures:  (code)   => api.get(`/api/operations/departures/${code}`),
  getArrivals:    (code)   => api.get(`/api/operations/arrivals/${code}`),
  updateStatus:   (id, data) => api.patch(`/api/operations/flights/${id}/status`, data),
};

// ---------- Payments ----------
export const paymentsApi = {
  charge:         (data) => api.post('/api/payments/charge', data),
  getByBooking:   (id)   => api.get(`/api/payments/booking/${id}`),
  getTransaction: (id)   => api.get(`/api/payments/${id}`),
  refund:         (id, data) => api.post(`/api/payments/${id}/refund`, data),
};

export default api;
