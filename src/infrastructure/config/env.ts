import { z } from 'zod';

const envSchema = z.object({
  NODE_ENV: z.enum(['development', 'test', 'production']).default('development'),
  PORT: z.coerce.number().int().positive().default(8080),
  DATABASE_URL: z.string().min(1, 'DATABASE_URL es obligatoria'),
  DB_POOL_MAX: z.coerce.number().int().positive().max(50).default(5),
  STORAGE_PROVIDER: z.enum(['local', 'gcs']).default('local'),
  STORAGE_LOCAL_PATH: z.string().min(1).default('/data/uploads'),
  GCS_BUCKET_NAME: z.string().optional(),
  /** Secreto para cifrado en reposo; obligatorio en producción. */
  ENCRYPTION_KEY: z.string().min(16).optional(),
  LOG_LEVEL: z
    .enum(['fatal', 'error', 'warn', 'info', 'debug', 'trace', 'silent'])
    .default('info'),
});

export type AppConfig = z.infer<typeof envSchema>;

/**
 * Valida `process.env` al arranque (fail-fast). Aplica reglas de negocio de
 * configuración que no se pueden expresar solo con el esquema Zod.
 */
export function loadConfig(env: NodeJS.ProcessEnv = process.env): AppConfig {
  const parsed = envSchema.safeParse(env);
  if (!parsed.success) {
    const detail = parsed.error.issues
      .map((issue) => `${issue.path.join('.') || '(env)'}: ${issue.message}`)
      .join('; ');
    throw new Error(`Configuración inválida: ${detail}`);
  }

  const config = parsed.data;

  if (config.NODE_ENV === 'production' && config.STORAGE_PROVIDER === 'local') {
    throw new Error(
      'Configuración inválida: STORAGE_PROVIDER=local no está permitido en producción',
    );
  }

  if (config.STORAGE_PROVIDER === 'gcs' && !config.GCS_BUCKET_NAME) {
    throw new Error(
      'Configuración inválida: GCS_BUCKET_NAME es obligatorio cuando STORAGE_PROVIDER=gcs',
    );
  }

  if (config.NODE_ENV === 'production' && !config.ENCRYPTION_KEY) {
    throw new Error('Configuración inválida: ENCRYPTION_KEY es obligatoria en producción');
  }

  return config;
}
