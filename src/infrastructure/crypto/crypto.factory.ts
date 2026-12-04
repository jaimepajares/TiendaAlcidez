import type { CryptoPort } from '../../application/ports/CryptoPort';
import type { AppConfig } from '../config/env';
import { AesGcmCrypto } from './AesGcmCrypto';

/**
 * Secreto por defecto para desarrollo y tests. En producción `ENCRYPTION_KEY`
 * es obligatoria (ver `loadConfig`), así que este valor nunca cifra datos
 * reales.
 */
const SECRETO_DESARROLLO = 'desarrollo-solo-cambiar-en-produccion';

/** Selecciona el adaptador de cifrado según la configuración. */
export function createCrypto(config: AppConfig): CryptoPort {
  return new AesGcmCrypto(config.ENCRYPTION_KEY ?? SECRETO_DESARROLLO);
}
