import { defineConfig } from 'drizzle-kit';
import { config as loadDotenv } from 'dotenv';

// En local la configuración vive en `.env.local`; en Cloud Run llega por variables de entorno.
loadDotenv({ path: process.env.ENV_FILE ?? '.env.local', quiet: true });

export default defineConfig({
  schema: './src/infrastructure/persistence/schema.ts',
  out: './drizzle',
  dialect: 'postgresql',
  dbCredentials: {
    url: process.env.DATABASE_URL ?? '',
  },
  verbose: true,
  strict: true,
});
