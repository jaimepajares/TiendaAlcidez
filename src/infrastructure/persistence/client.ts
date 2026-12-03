import { drizzle, type PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import postgres from 'postgres';
import type { AppConfig } from '../config/env';
import * as schema from './schema';

export interface Database {
  sql: postgres.Sql;
  db: PostgresJsDatabase<typeof schema>;
}

/**
 * Crea el pool de `postgres.js` y la instancia de Drizzle. El pool se acota con
 * DB_POOL_MAX para no saturar Cloud SQL al escalar horizontalmente.
 */
export function createDatabase(config: AppConfig): Database {
  const sql = postgres(config.DATABASE_URL, {
    max: config.DB_POOL_MAX,
    idle_timeout: 20,
    connect_timeout: 10,
  });

  const db = drizzle(sql, { schema });

  return { sql, db };
}
