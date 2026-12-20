import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import { env } from './config/env.js';
import routes from './routes/index.js';
import { errorHandler } from './middleware/error.js';

export function createApp() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(helmet());
  app.use(cors({ origin: (origin, cb) => (!origin || env.corsOrigins.includes(origin) || env.corsOrigins.includes('*') ? cb(null, true) : cb(new Error('Origin not allowed by CORS'))) }));
  app.use(express.json({ limit: '50kb' }));
  app.use('/api', routes);
  app.use(errorHandler);
  return app;
}
