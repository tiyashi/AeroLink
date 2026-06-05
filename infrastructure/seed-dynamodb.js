/**
 * Seeds DynamoDB tables with initial flight data, flight operations, and default users.
 * Run: node infrastructure/seed-dynamodb.js
 */
const { DynamoDBClient } = require('@aws-sdk/client-dynamodb');
const { DynamoDBDocumentClient, PutCommand, GetCommand } = require('@aws-sdk/lib-dynamodb');
const bcrypt = require('bcryptjs');

const client = new DynamoDBClient({ region: process.env.AWS_REGION || 'us-east-1' });
const db = DynamoDBDocumentClient.from(client, { marshallOptions: { removeUndefinedValues: true } });

const FLIGHTS    = 'aerolink-flights';
const FLIGHT_OPS = 'aerolink-flight-ops';
const USERS      = 'aerolink-users';

const flights = [
  {
    id: 'FL-001', flightNumber: 'AE101',
    origin: 'LHR', originCity: 'London',
    destination: 'JFK', destinationCity: 'New York',
    departureTime: '2026-07-15T08:00:00Z', arrivalTime: '2026-07-15T19:00:00Z',
    duration: '11h 00m', aircraft: 'Boeing 777',
    totalSeats: 300, availableSeats: 142,
    price: { economy: 450, business: 1200, first: 2800 },
    status: 'scheduled',
  },
  {
    id: 'FL-002', flightNumber: 'AE202',
    origin: 'JFK', originCity: 'New York',
    destination: 'DXB', destinationCity: 'Dubai',
    departureTime: '2026-07-16T14:00:00Z', arrivalTime: '2026-07-17T10:00:00Z',
    duration: '12h 00m', aircraft: 'Airbus A380',
    totalSeats: 500, availableSeats: 230,
    price: { economy: 680, business: 1800, first: 4200 },
    status: 'scheduled',
  },
  {
    id: 'FL-003', flightNumber: 'AE305',
    origin: 'DXB', originCity: 'Dubai',
    destination: 'SIN', destinationCity: 'Singapore',
    departureTime: '2026-07-17T22:00:00Z', arrivalTime: '2026-07-18T08:00:00Z',
    duration: '7h 00m', aircraft: 'Boeing 787',
    totalSeats: 250, availableSeats: 58,
    price: { economy: 320, business: 900, first: 2100 },
    status: 'scheduled',
  },
  {
    id: 'FL-004', flightNumber: 'AE410',
    origin: 'SIN', originCity: 'Singapore',
    destination: 'SYD', destinationCity: 'Sydney',
    departureTime: '2026-07-20T06:00:00Z', arrivalTime: '2026-07-20T17:00:00Z',
    duration: '8h 00m', aircraft: 'Airbus A350',
    totalSeats: 350, availableSeats: 75,
    price: { economy: 510, business: 1400, first: 3100 },
    status: 'scheduled',
  },
  {
    id: 'FL-005', flightNumber: 'AE512',
    origin: 'LHR', originCity: 'London',
    destination: 'CDG', destinationCity: 'Paris',
    departureTime: '2026-07-18T09:30:00Z', arrivalTime: '2026-07-18T11:45:00Z',
    duration: '1h 15m', aircraft: 'Airbus A320',
    totalSeats: 180, availableSeats: 95,
    price: { economy: 120, business: 380, first: 700 },
    status: 'scheduled',
  },
  {
    id: 'FL-006', flightNumber: 'AE603',
    origin: 'CMB', originCity: 'Colombo',
    destination: 'DXB', destinationCity: 'Dubai',
    departureTime: '2026-07-19T02:30:00Z', arrivalTime: '2026-07-19T06:00:00Z',
    duration: '3h 30m', aircraft: 'Airbus A330',
    totalSeats: 280, availableSeats: 150,
    price: { economy: 280, business: 750, first: 1600 },
    status: 'scheduled',
  },
  {
    id: 'FL-007', flightNumber: 'AE704',
    origin: 'DXB', originCity: 'Dubai',
    destination: 'LHR', destinationCity: 'London',
    departureTime: '2026-07-21T08:00:00Z', arrivalTime: '2026-07-21T14:00:00Z',
    duration: '8h 00m', aircraft: 'Boeing 777',
    totalSeats: 300, availableSeats: 200,
    price: { economy: 550, business: 1500, first: 3200 },
    status: 'scheduled',
  },
];

const flightOps = [
  {
    id: 'FL-001', flightNumber: 'AE101',
    origin: 'LHR', destination: 'JFK',
    scheduledDeparture: '2026-07-15T08:00:00Z', scheduledArrival: '2026-07-15T19:00:00Z',
    estimatedDeparture: '2026-07-15T08:00:00Z', estimatedArrival: '2026-07-15T19:00:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'B12', arrivalGate: 'C8',
    departureTerminal: 'Terminal 5', arrivalTerminal: 'Terminal 4',
    aircraft: 'Boeing 777', aircraftRegistration: 'G-AELH',
    status: 'scheduled', delayMinutes: 0, delayReason: null,
    alerts: [], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-002', flightNumber: 'AE202',
    origin: 'JFK', destination: 'DXB',
    scheduledDeparture: '2026-07-16T14:00:00Z', scheduledArrival: '2026-07-17T10:00:00Z',
    estimatedDeparture: '2026-07-16T14:45:00Z', estimatedArrival: '2026-07-17T10:45:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'A22', arrivalGate: 'D14',
    departureTerminal: 'Terminal 4', arrivalTerminal: 'Terminal 3',
    aircraft: 'Airbus A380', aircraftRegistration: 'A6-AEL',
    status: 'delayed', delayMinutes: 45, delayReason: 'Late aircraft arrival from previous sector',
    alerts: ['Flight delayed by 45 minutes'], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-003', flightNumber: 'AE305',
    origin: 'DXB', destination: 'SIN',
    scheduledDeparture: '2026-07-17T22:00:00Z', scheduledArrival: '2026-07-18T08:00:00Z',
    estimatedDeparture: '2026-07-17T22:00:00Z', estimatedArrival: '2026-07-18T08:00:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'F6', arrivalGate: 'E3',
    departureTerminal: 'Terminal 1', arrivalTerminal: 'Terminal 2',
    aircraft: 'Boeing 787', aircraftRegistration: '9V-AEL',
    status: 'scheduled', delayMinutes: 0, delayReason: null,
    alerts: [], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-004', flightNumber: 'AE410',
    origin: 'SIN', destination: 'SYD',
    scheduledDeparture: '2026-07-20T06:00:00Z', scheduledArrival: '2026-07-20T17:00:00Z',
    estimatedDeparture: '2026-07-20T06:00:00Z', estimatedArrival: '2026-07-20T17:00:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'C11', arrivalGate: 'B4',
    departureTerminal: 'Terminal 3', arrivalTerminal: 'Terminal 1',
    aircraft: 'Airbus A350', aircraftRegistration: 'VH-AEL',
    status: 'scheduled', delayMinutes: 0, delayReason: null,
    alerts: [], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-005', flightNumber: 'AE512',
    origin: 'LHR', destination: 'CDG',
    scheduledDeparture: '2026-07-18T09:30:00Z', scheduledArrival: '2026-07-18T11:45:00Z',
    estimatedDeparture: '2026-07-18T09:30:00Z', estimatedArrival: '2026-07-18T11:45:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'A5', arrivalGate: 'G9',
    departureTerminal: 'Terminal 2', arrivalTerminal: 'Terminal 2E',
    aircraft: 'Airbus A320', aircraftRegistration: 'F-AELX',
    status: 'boarding', delayMinutes: 0, delayReason: null,
    alerts: ['Boarding now at Gate A5'], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-006', flightNumber: 'AE603',
    origin: 'CMB', destination: 'DXB',
    scheduledDeparture: '2026-07-19T02:30:00Z', scheduledArrival: '2026-07-19T06:00:00Z',
    estimatedDeparture: '2026-07-19T02:30:00Z', estimatedArrival: '2026-07-19T06:00:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'D3', arrivalGate: 'A11',
    departureTerminal: 'Terminal 1', arrivalTerminal: 'Terminal 3',
    aircraft: 'Airbus A330', aircraftRegistration: '4R-AEL',
    status: 'scheduled', delayMinutes: 0, delayReason: null,
    alerts: [], statusHistory: [], updatedAt: new Date().toISOString(),
  },
  {
    id: 'FL-007', flightNumber: 'AE704',
    origin: 'DXB', destination: 'LHR',
    scheduledDeparture: '2026-07-21T08:00:00Z', scheduledArrival: '2026-07-21T14:00:00Z',
    estimatedDeparture: '2026-07-21T08:00:00Z', estimatedArrival: '2026-07-21T14:00:00Z',
    actualDeparture: null, actualArrival: null,
    departureGate: 'B7', arrivalGate: 'D2',
    departureTerminal: 'Terminal 3', arrivalTerminal: 'Terminal 5',
    aircraft: 'Boeing 777', aircraftRegistration: 'G-AELX',
    status: 'scheduled', delayMinutes: 0, delayReason: null,
    alerts: [], statusHistory: [], updatedAt: new Date().toISOString(),
  },
];

async function seedUsers() {
  const defaultUsers = [
    { id: 'usr-001', name: 'Alice Passenger', email: 'alice@example.com', password: 'password123', role: 'passenger' },
    { id: 'usr-002', name: 'Bob Staff',       email: 'bob@aerolink.com',   password: 'staffpass456', role: 'staff' },
    { id: 'usr-003', name: 'Carol Admin',     email: 'carol@aerolink.com', password: 'adminpass789', role: 'admin' },
  ];

  for (const u of defaultUsers) {
    // Only seed if not already present (avoid overwriting passwords)
    const existing = await db.send(new GetCommand({ TableName: USERS, Key: { id: u.id } }));
    if (!existing.Item) {
      const hashed = await bcrypt.hash(u.password, 10);
      await db.send(new PutCommand({ TableName: USERS, Item: { ...u, password: hashed, createdAt: new Date().toISOString() } }));
      console.log(`  Seeded user: ${u.email}`);
    } else {
      console.log(`  User already exists: ${u.email}`);
    }
  }
}

async function seedTable(tableName, items, label) {
  for (const item of items) {
    await db.send(new PutCommand({ TableName: tableName, Item: item }));
    console.log(`  Seeded ${label}: ${item.id}`);
  }
}

async function main() {
  console.log('\n=== Seeding AeroLink DynamoDB Tables ===\n');

  console.log('[1/3] Seeding flights...');
  await seedTable(FLIGHTS, flights, 'flight');

  console.log('\n[2/3] Seeding flight operations...');
  await seedTable(FLIGHT_OPS, flightOps, 'flight-op');

  console.log('\n[3/3] Seeding default users...');
  await seedUsers();

  console.log('\n✓ Seeding complete!\n');
  console.log('Default credentials:');
  console.log('  alice@example.com / password123  (passenger)');
  console.log('  bob@aerolink.com  / staffpass456 (staff)');
  console.log('  carol@aerolink.com / adminpass789 (admin)');
}

main().catch(err => { console.error('Seed error:', err); process.exit(1); });
