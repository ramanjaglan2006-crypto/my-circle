const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { parseOrThrow, searchUsersQuerySchema, uuidSchema } = require('../utils/validators');

function createUserRoutes({ userService, requireAuth }) {
  const router = express.Router();

  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const query = parseOrThrow(searchUsersQuerySchema, req.query);
      const result = await userService.searchUsers(req.user.id, query);
      res.status(200).json(result);
    })
  );

  router.get(
    '/:id',
    asyncHandler(async (req, res) => {
      const targetUserId = parseOrThrow(uuidSchema, req.params.id);
      const user = await userService.getUserById(req.user.id, targetUserId);
      res.status(200).json({ user });
    })
  );

  return router;
}

module.exports = { createUserRoutes };
