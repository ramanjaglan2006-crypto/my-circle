const express = require('express');

function createHealthRoutes(db) {
  const router = express.Router();

  router.get('/live', (_req, res) => {
    res.status(200).json({
      status: 'ok',
      service: 'my-circle-api',
      timestamp: new Date().toISOString(),
    });
  });

  router.get('/', async (_req, res) => {
    try {
      await db.healthCheck();
      res.status(200).json({
        status: 'ok',
        service: 'my-circle-api',
        database: 'connected',
        timestamp: new Date().toISOString(),
      });
    } catch (_err) {
      res.status(503).json({
        status: 'degraded',
        service: 'my-circle-api',
        database: 'disconnected',
        timestamp: new Date().toISOString(),
      });
    }
  });

  return router;
}

module.exports = { createHealthRoutes };
