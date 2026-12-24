const fs = require('node:fs');
const path = require('node:path');
const express = require('express');
const helmet = require('helmet');
const { createAuthRouter, requireAuth } = require('./auth/auth');
const { createOrderRepository } = require('./orders/orderRepository');
const { createOrderRouter } = require('./orders/orderRoutes');
const { createOrderService } = require('./orders/orderService');
const { todayIn } = require('./shared/dates');
const { errorHandler } = require('./shared/errorHandler');
const { NotFoundError } = require('./shared/errors');

/** Wires the app together. Everything it needs is passed in, so tests can swap any part. */
function createApp({ db, config, getToday = () => todayIn(config.timeZone) }) {
  const orderService = createOrderService({ repository: createOrderRepository(db), getToday });

  const app = express();
  app.set('trust proxy', config.trustProxy ?? 0);
  app.use(helmet());
  app.use(express.json({ limit: '10kb' }));

  app.get('/api/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', createAuthRouter(config));
  app.use('/api/orders', requireAuth(config.jwtSecret), createOrderRouter({ orderService, getToday }));
  app.use('/api', () => {
    throw new NotFoundError();
  });

  // After `npm run build`, one server hosts both the API and the dashboard.
  if (config.frontendDist && fs.existsSync(config.frontendDist)) {
    app.use(express.static(config.frontendDist));
    app.get('/{*path}', (req, res) => res.sendFile(path.join(config.frontendDist, 'index.html')));
  }

  app.use(errorHandler);
  return app;
}

module.exports = { createApp };
