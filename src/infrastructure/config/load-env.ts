import { config } from 'dotenv';

/**
 * Carga `.env.local` en el proceso. En contenedores/CI las variables ya vienen
 * inyectadas, por lo que la ausencia del archivo no es un error.
 */
export function loadEnv(): void {
  const path = process.env.ENV_FILE ?? '.env.local';
  config({ path, quiet: true });
}
