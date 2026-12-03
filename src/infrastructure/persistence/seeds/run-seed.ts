import { loadConfig } from '../../config/env';
import { loadEnv } from '../../config/load-env';
import { createDatabase } from '../client';
import { seedCatalogs } from './seed-catalogs';
import { seedRbac } from './seed-rbac';

/**
 * Punto de entrada de `npm run db:seed`. Se ejecuta después de las migraciones
 * y es seguro repetirlo: el seed es idempotente.
 */
async function main(): Promise<void> {
  loadEnv();
  const { db, sql } = createDatabase(loadConfig());

  try {
    await seedCatalogs(db);
    await seedRbac(db);
    console.log('Catálogos y RBAC de Fase 1 sembrados (idempotente).');
  } finally {
    await sql.end({ timeout: 5 });
  }
}

main().catch((error: unknown) => {
  console.error('Error al sembrar catálogos y RBAC:', error);
  process.exitCode = 1;
});
