// Sample flight data (in-memory store — will be replaced by DynamoDB)
const flights = [
  {
    id: 'FL-001',
    flightNumber: 'AE101',
    origin: 'LHR',
    originCity: 'London',
    destination: 'JFK',
    destinationCity: 'New York',
    departureTime: '2026-06-15T08:00:00Z',
    arrivalTime: '2026-06-15T11:00:00Z',
    duration: '11h 00m',
    aircraft: 'Boeing 777',
    totalSeats: 300,
    availableSeats: 142,
    price: { economy: 450, business: 1200, first: 2800 },
    status: 'scheduled'
  },
  {
    id: 'FL-002',
    flightNumber: 'AE202',
    origin: 'JFK',
    originCity: 'New York',
    destination: 'DXB',
    destinationCity: 'Dubai',
    departureTime: '2026-06-16T14:00:00Z',
    arrivalTime: '2026-06-17T10:00:00Z',
    duration: '12h 00m',
    aircraft: 'Airbus A380',
    totalSeats: 500,
    availableSeats: 230,
    price: { economy: 680, business: 1800, first: 4200 },
    status: 'scheduled'
  },
  {
    id: 'FL-003',
    flightNumber: 'AE305',
    origin: 'DXB',
    originCity: 'Dubai',
    destination: 'SIN',
    destinationCity: 'Singapore',
    departureTime: '2026-06-17T22:00:00Z',
    arrivalTime: '2026-06-18T08:00:00Z',
    duration: '7h 00m',
    aircraft: 'Boeing 787',
    totalSeats: 250,
    availableSeats: 58,
    price: { economy: 320, business: 900, first: 2100 },
    status: 'scheduled'
  },
  {
    id: 'FL-004',
    flightNumber: 'AE410',
    origin: 'SIN',
    originCity: 'Singapore',
    destination: 'SYD',
    destinationCity: 'Sydney',
    departureTime: '2026-06-20T06:00:00Z',
    arrivalTime: '2026-06-20T17:00:00Z',
    duration: '8h 00m',
    aircraft: 'Airbus A350',
    totalSeats: 350,
    availableSeats: 0,
    price: { economy: 510, business: 1400, first: 3100 },
    status: 'fully_booked'
  },
  {
    id: 'FL-005',
    flightNumber: 'AE512',
    origin: 'LHR',
    originCity: 'London',
    destination: 'CDG',
    destinationCity: 'Paris',
    departureTime: '2026-06-18T09:30:00Z',
    arrivalTime: '2026-06-18T11:45:00Z',
    duration: '1h 15m',
    aircraft: 'Airbus A320',
    totalSeats: 180,
    availableSeats: 95,
    price: { economy: 120, business: 380, first: 700 },
    status: 'scheduled'
  }
];

const bookings = [];

module.exports = { flights, bookings };
