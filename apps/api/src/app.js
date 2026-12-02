const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const env = require('./config/env');
const { createAuthService } = require('./services/authService');
const { createUserService } = require('./services/userService');
const { createRelationshipService } = require('./services/relationshipService');
const { createAuthMiddleware } = require('./middleware/auth');
const { createApiLimiter, createAuthLimiter } = require('./middleware/rateLimit');
const { errorHandler, notFoundHandler } = require('./middleware/errorHandler');
const { createHealthRoutes } = require('./routes/healthRoutes');
const { createAuthRoutes } = require('./routes/authRoutes');
const { createProfileRoutes } = require('./routes/profileRoutes');
const { createUserRoutes } = require('./routes/userRoutes');
const { createRelationshipRoutes } = require('./routes/relationshipRoutes');
const { createActivityRoutes } = require('./routes/activityRoutes');

function createApp({ db, authLimiterOptions, apiLimiterOptions } = {}) {
  const app = express();

  app.disable('x-powered-by');
  if (env.trustProxy > 0) {
    app.set('trust proxy', env.trustProxy);
  }

  app.use(helmet());
  app.use(
    cors({
      origin(origin, callback) {
        if (!origin) {
          return callback(null, true);
        }
        if (env.corsOrigins.includes('*') || env.corsOrigins.includes(origin)) {
          return callback(null, true);
        }
        return callback(new Error('CORS: Origin not allowed'));
      },
      methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
      allowedHeaders: ['Content-Type', 'Authorization'],
      maxAge: 600,
    })
  );
  app.use(express.json({ limit: '16kb' }));

  const authService = createAuthService(db);
  const userService = createUserService(db);
  const relationshipService = createRelationshipService(db);
  const requireAuth = createAuthMiddleware(authService);

  const authLimiter = createAuthLimiter({
    skip: () => env.nodeEnv === 'test' && !authLimiterOptions?.forceInTest,
    ...authLimiterOptions,
  });
  const apiLimiter = createApiLimiter({
    skip: () => env.nodeEnv === 'test' && !apiLimiterOptions?.forceInTest,
    ...apiLimiterOptions,
  });

  app.use('/api/health', createHealthRoutes(db));
  app.use('/api', apiLimiter);
  app.use('/api/auth', createAuthRoutes({ authService, requireAuth, authLimiter }));
  app.use('/api/profile', createProfileRoutes({ userService, requireAuth }));
  app.use('/api/users', createUserRoutes({ userService, requireAuth }));
  app.use('/api/relationships', createRelationshipRoutes({ relationshipService, requireAuth }));
  app.use('/api/activities', createActivityRoutes({ relationshipService, requireAuth }));

  app.use(notFoundHandler);
  app.use(errorHandler);

  return app;
}

module.exports = { createApp };
