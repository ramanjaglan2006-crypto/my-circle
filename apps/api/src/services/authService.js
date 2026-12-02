const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const env = require('../config/env');
const { conflict, unauthorized } = require('../utils/errors');
const { toPrivateUser } = require('../utils/mappers');

const BCRYPT_ROUNDS = 12;

function createAuthService(db) {
  function signToken(user) {
    return jwt.sign(
      {
        sub: user.id,
      },
      env.jwtSecret,
      {
        expiresIn: env.jwtExpiresIn,
        issuer: 'my-circle-api',
      }
    );
  }

  function verifyToken(token) {
    try {
      return jwt.verify(token, env.jwtSecret, {
        issuer: 'my-circle-api',
      });
    } catch (_err) {
      throw unauthorized('Invalid or expired authentication token.', 'INVALID_TOKEN');
    }
  }

  async function register({ name, email, password, bio, location, privacySetting }) {
    const passwordHash = await bcrypt.hash(password, BCRYPT_ROUNDS);

    try {
      const result = await db.query(
        `INSERT INTO users (email, password_hash, name, bio, location, privacy_setting)
         VALUES ($1, $2, $3, $4, $5, $6)
         RETURNING id, email, name, bio, location, privacy_setting, created_at, updated_at`,
        [email, passwordHash, name, bio ?? '', location ?? '', privacySetting ?? 'open']
      );
      const user = toPrivateUser(result.rows[0]);
      const token = signToken(user);
      return { token, user };
    } catch (err) {
      if (err && err.code === '23505') {
        throw conflict('An account with this email already exists.', 'EMAIL_ALREADY_EXISTS');
      }
      throw err;
    }
  }

  async function login({ email, password }) {
    const result = await db.query(
      `SELECT id, email, password_hash, name, bio, location, privacy_setting, created_at, updated_at
       FROM users
       WHERE LOWER(email) = LOWER($1)
       LIMIT 1`,
      [email]
    );

    const row = result.rows[0];
    if (!row) {
      throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const passwordMatches = await bcrypt.compare(password, row.password_hash);
    if (!passwordMatches) {
      throw unauthorized('Invalid email or password.', 'INVALID_CREDENTIALS');
    }

    const user = toPrivateUser(row);
    const token = signToken(user);
    return { token, user };
  }

  async function getAuthenticatedUser(userId) {
    const result = await db.query(
      `SELECT id, email, name, bio, location, privacy_setting, created_at, updated_at
       FROM users
       WHERE id = $1
       LIMIT 1`,
      [userId]
    );
    const user = toPrivateUser(result.rows[0]);
    if (!user) {
      throw unauthorized('Account no longer exists.', 'INVALID_TOKEN');
    }
    return user;
  }

  return {
    register,
    login,
    verifyToken,
    getAuthenticatedUser,
  };
}

module.exports = { createAuthService };
