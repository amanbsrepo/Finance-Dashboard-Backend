const jwt = require('jsonwebtoken');

const MIN_SECRET_LENGTH = 32;

function getSecret() {
  const secret = process.env.JWT_SECRET || '';
  if (secret.length < MIN_SECRET_LENGTH) {
    throw new Error(`JWT_SECRET must be set to at least ${MIN_SECRET_LENGTH} characters.`);
  }
  return secret;
}

function signToken(payload) {
  return jwt.sign(payload, getSecret(), { algorithm: 'HS256', expiresIn: process.env.JWT_EXPIRES_IN || '1h' });
}

function verifyToken(token) {
  return jwt.verify(token, getSecret(), { algorithms: ['HS256'] });
}

module.exports = { getSecret, signToken, verifyToken };
