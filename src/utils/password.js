const bcrypt = require('bcryptjs');

// Tests create many accounts, so they use the cheapest setting.
const HASH_ROUNDS = process.env.NODE_ENV === 'test' ? 4 : 12;

const hashPassword = (password) => bcrypt.hash(password, HASH_ROUNDS);
const verifyPassword = (password, hash) => bcrypt.compare(password, hash);

module.exports = { hashPassword, verifyPassword };
