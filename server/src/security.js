import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';

const ISSUER = 'bu-chijiao';
const AUDIENCE = 'bu-chijiao-web';

export function hashPassword(password, rounds = 10) {
  return bcrypt.hash(password, rounds);
}

export function verifyPassword(password, hash) {
  return bcrypt.compare(password, hash);
}

export function signToken(user, config) {
  return jwt.sign(
    { sub: String(user.id), username: user.username },
    config.jwtSecret,
    { expiresIn: config.jwtExpiresIn, issuer: ISSUER, audience: AUDIENCE }
  );
}

export function verifyToken(token, config) {
  return jwt.verify(token, config.jwtSecret, { issuer: ISSUER, audience: AUDIENCE });
}
