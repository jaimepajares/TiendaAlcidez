import { describe, expect, it } from 'vitest';
import { loadConfig } from '../../infrastructure/config/env';

const baseEnv = {
  DATABASE_URL: 'postgresql://app_user:app_password@localhost:5432/tienda_alcidez',
  NODE_ENV: 'development',
};

describe('loadConfig', () => {
  it('aplica valores por defecto en desarrollo', () => {
    const config = loadConfig(baseEnv as NodeJS.ProcessEnv);

    expect(config.PORT).toBe(8080);
    expect(config.DB_POOL_MAX).toBe(5);
    expect(config.STORAGE_PROVIDER).toBe('local');
  });

  it('rechaza STORAGE_PROVIDER=local en producción', () => {
    expect(() =>
      loadConfig({ ...baseEnv, NODE_ENV: 'production' } as NodeJS.ProcessEnv),
    ).toThrow(/producción/);
  });

  it('exige GCS_BUCKET_NAME cuando el proveedor es gcs', () => {
    expect(() =>
      loadConfig({ ...baseEnv, STORAGE_PROVIDER: 'gcs' } as NodeJS.ProcessEnv),
    ).toThrow(/GCS_BUCKET_NAME/);
  });

  it('exige ENCRYPTION_KEY en producción', () => {
    expect(() =>
      loadConfig({
        ...baseEnv,
        NODE_ENV: 'production',
        STORAGE_PROVIDER: 'gcs',
        GCS_BUCKET_NAME: 'bucket',
      } as NodeJS.ProcessEnv),
    ).toThrow(/ENCRYPTION_KEY/);
  });

  it('exige DATABASE_URL', () => {
    expect(() => loadConfig({ NODE_ENV: 'development' } as NodeJS.ProcessEnv)).toThrow(
      /DATABASE_URL/,
    );
  });
});
