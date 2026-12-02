const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { activityQuerySchema, parseOrThrow } = require('../utils/validators');

function createActivityRoutes({ relationshipService, requireAuth }) {
  const router = express.Router();

  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const { limit } = parseOrThrow(activityQuerySchema, req.query);
      const activities = await relationshipService.listActivities(req.user.id, limit);
      res.status(200).json({ activities });
    })
  );

  return router;
}

module.exports = { createActivityRoutes };
