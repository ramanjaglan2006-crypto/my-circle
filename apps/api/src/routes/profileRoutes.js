const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { parseOrThrow, updateProfileSchema } = require('../utils/validators');

function createProfileRoutes({ userService, requireAuth }) {
  const router = express.Router();

  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const user = await userService.getProfile(req.user.id);
      res.status(200).json({ user });
    })
  );

  router.patch(
    '/',
    asyncHandler(async (req, res) => {
      const updates = parseOrThrow(updateProfileSchema, req.body);
      const user = await userService.updateProfile(req.user.id, updates);
      res.status(200).json({ user });
    })
  );

  return router;
}

module.exports = { createProfileRoutes };
