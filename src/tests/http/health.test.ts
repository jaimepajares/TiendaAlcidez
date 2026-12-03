import { describe, expect, it } from 'vitest';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import { loadConfig } from '../../infrastructure/config/env';
import { buildServer } from '../../interfaces/http/server';

const config = loadConfig({
  DATABASE_URL: 'postgresql://app_user:app_password@localhost:5432/tienda_alcidez',
  NODE_ENV: 'test',
  LOG_LEVEL: 'silent',
} as NodeJS.ProcessEnv);

const storageStub: FileStoragePort = {
  put: async () => undefined,
  get: async () => Buffer.from(''),
  getDownloadUrl: async () => '/files/x',
  delete: async () => undefined,
};

describe('HTTP', () => {
  it('GET /health responde 200 sin tocar la base', async () => {
    const app = buildServer({
      config,
      health: { ping: async () => undefined },
      storage: storageStub,
    });

    const response = await app.inject({ method: 'GET', url: '/health' });

    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({ status: 'ok' });
    await app.close();
  });

  it('GET /ready responde 200 cuando la base responde', async () => {
    const app = buildServer({
      config,
      health: { ping: async () => undefined },
      storage: storageStub,
    });

    const response = await app.inject({ method: 'GET', url: '/ready' });

    expect(response.statusCode).toBe(200);
    await app.close();
  });

  it('GET /ready responde 503 cuando la base falla', async () => {
    const app = buildServer({
      config,
      health: {
        ping: async () => {
          throw new Error('db caída');
        },
      },
      storage: storageStub,
    });

    const response = await app.inject({ method: 'GET', url: '/ready' });

    expect(response.statusCode).toBe(503);
    await app.close();
  });
});
