const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { loginSchema, parseOrThrow, registerSchema } = require('../utils/validators');

function createAuthRoutes({ authService, requireAuth, authLimiter }) {
  const router = express.Router();

  router.post(
    '/register',
    authLimiter,
    asyncHandler(async (req, res) => {
      const input = parseOrThrow(registerSchema, req.body);
      const result = await authService.register(input);
      res.status(201).json(result);
    })
  );

  router.post(
    '/login',
    authLimiter,
    asyncHandler(async (req, res) => {
      const input = parseOrThrow(loginSchema, req.body);
      const result = await authService.login(input);
      res.status(200).json(result);
    })
  );

  router.get(
    '/me',
    requireAuth,
    asyncHandler(async (req, res) => {
      res.status(200).json({ user: req.user });
    })
  );

  return router;
}

module.exports = { createAuthRoutes };
