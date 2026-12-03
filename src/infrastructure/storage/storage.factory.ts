import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import type { AppConfig } from '../config/env';
import { GcsFileStorage } from './GcsFileStorage';
import { LocalFileStorage } from './LocalFileStorage';

/**
 * Selecciona el adaptador de almacenamiento según `STORAGE_PROVIDER`.
 * Único punto que conoce las implementaciones concretas.
 */
export function createFileStorage(config: AppConfig): FileStoragePort {
  if (config.STORAGE_PROVIDER === 'gcs') {
    if (!config.GCS_BUCKET_NAME) {
      throw new Error('GCS_BUCKET_NAME es obligatorio cuando STORAGE_PROVIDER=gcs');
    }
    return new GcsFileStorage(config.GCS_BUCKET_NAME);
  }

  return new LocalFileStorage(config.STORAGE_LOCAL_PATH);
}
