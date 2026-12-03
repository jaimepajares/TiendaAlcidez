import type { DatabaseHealthPort } from './application/ports/DatabaseHealthPort';
import { loadConfig } from './infrastructure/config/env';
import { loadEnv } from './infrastructure/config/load-env';
import { createDatabase } from './infrastructure/persistence/client';
import { createFileStorage } from './infrastructure/storage/storage.factory';
import { buildServer } from './interfaces/http/server';

// Carga `.env.local` antes de validar la configuración (no-op en contenedores).
loadEnv();

/**
 * Composition Root: valida la configuración, instancia adaptadores concretos y
 * los inyecta en la capa HTTP. Único lugar que conoce implementaciones.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const { sql } = createDatabase(config);
  const storage = createFileStorage(config);

  const health: DatabaseHealthPort = {
    ping: async () => {
      await sql`select 1`;
    },
  };

  const app = buildServer({ config, health, storage });

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, 'cerrando servidor');
    try {
      await app.close();
      await sql.end({ timeout: 5 });
      process.exit(0);
    } catch (error) {
      app.log.error(error, 'error durante el cierre');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ host: '0.0.0.0', port: config.PORT });
  } catch (error) {
    app.log.error(error, 'no se pudo iniciar el servidor');
    await sql.end({ timeout: 5 });
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
