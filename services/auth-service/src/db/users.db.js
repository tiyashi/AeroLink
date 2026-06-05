const users = require('../data/users');

async function findByEmail(email) {
  return users.find(u => u.email === email) || null;
}

async function findById(id) {
  return users.find(u => u.id === id) || null;
}

async function createUser(user) {
  if (users.find(u => u.id === user.id)) {
    throw Object.assign(new Error('User already exists'), { status: 409 });
  }
  users.push(user);
  return user;
}

module.exports = { findByEmail, findById, createUser };
