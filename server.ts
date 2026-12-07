import 'dotenv/config';
import { createApp } from './server/app.ts';
import { getEnvConfig } from './server/config/env.ts';
import { logger } from './server/utils/logger.ts';

async function start() {
  const { port } = getEnvConfig();
  const app = await createApp();
  app.listen(port, '0.0.0.0', () => {
    logger.info(`Server running at http://localhost:${port}`);
  });
}

start().catch((err) => {
  logger.error('Failed to start server', err);
  process.exit(1);
});
