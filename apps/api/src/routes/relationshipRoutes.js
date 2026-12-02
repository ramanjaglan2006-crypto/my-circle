const express = require('express');
const { asyncHandler } = require('../middleware/errorHandler');
const { createRelationshipSchema, parseOrThrow, uuidSchema } = require('../utils/validators');

function createRelationshipRoutes({ relationshipService, requireAuth }) {
  const router = express.Router();

  router.use(requireAuth);

  router.get(
    '/',
    asyncHandler(async (req, res) => {
      const overview = await relationshipService.listRelationships(req.user.id);
      res.status(200).json(overview);
    })
  );

  router.post(
    '/',
    asyncHandler(async (req, res) => {
      const { targetUserId } = parseOrThrow(createRelationshipSchema, req.body);
      const result = await relationshipService.createRelationship(req.user.id, targetUserId);
      res.status(201).json(result);
    })
  );

  router.post(
    '/:id/accept',
    asyncHandler(async (req, res) => {
      const relationshipId = parseOrThrow(uuidSchema, req.params.id);
      const result = await relationshipService.acceptRelationship(req.user.id, relationshipId);
      res.status(200).json(result);
    })
  );

  router.post(
    '/:id/reject',
    asyncHandler(async (req, res) => {
      const relationshipId = parseOrThrow(uuidSchema, req.params.id);
      const result = await relationshipService.rejectRelationship(req.user.id, relationshipId);
      res.status(200).json(result);
    })
  );

  router.delete(
    '/:id',
    asyncHandler(async (req, res) => {
      const relationshipId = parseOrThrow(uuidSchema, req.params.id);
      const result = await relationshipService.removeOrCancelRelationship(
        req.user.id,
        relationshipId
      );
      res.status(200).json(result);
    })
  );

  return router;
}

module.exports = { createRelationshipRoutes };
