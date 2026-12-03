import { mkdir, readFile, rm, writeFile } from 'node:fs/promises';
import { dirname, resolve, sep } from 'node:path';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';

/**
 * Adaptador de almacenamiento sobre el sistema de archivos local (volumen
 * Docker en desarrollo). En producción no se permite: ver validación de config.
 */
export class LocalFileStorage implements FileStoragePort {
  private readonly root: string;

  constructor(root: string) {
    this.root = resolve(root);
  }

  private resolveKey(key: string): string {
    const target = resolve(this.root, key);
    if (target !== this.root && !target.startsWith(this.root + sep)) {
      throw new Error(`Clave de archivo inválida: ${key}`);
    }
    return target;
  }

  async put(key: string, data: Buffer, _contentType: string): Promise<void> {
    const target = this.resolveKey(key);
    await mkdir(dirname(target), { recursive: true });
    await writeFile(target, data);
  }

  async get(key: string): Promise<Buffer> {
    return readFile(this.resolveKey(key));
  }

  async getDownloadUrl(key: string, _ttlSeconds: number): Promise<string> {
    // Servido por la propia app (no es una URL firmada) con autenticación a cargo del borde.
    return `/files/${key}`;
  }

  async delete(key: string): Promise<void> {
    await rm(this.resolveKey(key), { force: true });
  }
}
