import { createApp } from './app.js';
import { env } from './config/env.js';
import { repo } from './repositories/index.js';

createApp().listen(env.port, () => {
  console.log(`WinterCare API on http://localhost:${env.port}  |  database: ${repo.mode === 'dynamodb' ? 'AWS DynamoDB' : 'LOCAL DEMO STORE (not AWS)'}`);
});
