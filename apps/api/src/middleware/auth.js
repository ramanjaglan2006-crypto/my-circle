const { unauthorized } = require('../utils/errors');

function createAuthMiddleware(authService) {
  return async function requireAuth(req, _res, next) {
    try {
      const header = req.headers.authorization || '';
      const [scheme, token] = header.split(' ');
      if (scheme !== 'Bearer' || !token) {
        throw unauthorized('Missing or malformed Authorization header.', 'UNAUTHORIZED');
      }

      const payload = authService.verifyToken(token);
      if (!payload?.sub) {
        throw unauthorized('Invalid authentication token.', 'INVALID_TOKEN');
      }

      const user = await authService.getAuthenticatedUser(payload.sub);
      req.user = user;
      next();
    } catch (err) {
      next(err);
    }
  };
}

module.exports = { createAuthMiddleware };
