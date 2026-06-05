const bcrypt = require('bcryptjs');

// In-memory user store (simulates a database for the assignment)
// Roles: passenger, staff, admin
const users = [
  {
    id: 'usr-001',
    name: 'Alice Passenger',
    email: 'alice@example.com',
    password: bcrypt.hashSync('password123', 10),
    role: 'passenger'
  },
  {
    id: 'usr-002',
    name: 'Bob Staff',
    email: 'bob@aerolink.com',
    password: bcrypt.hashSync('staffpass456', 10),
    role: 'staff'
  },
  {
    id: 'usr-003',
    name: 'Carol Admin',
    email: 'carol@aerolink.com',
    password: bcrypt.hashSync('adminpass789', 10),
    role: 'admin'
  }
];

module.exports = users;
