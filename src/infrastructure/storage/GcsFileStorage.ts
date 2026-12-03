import { Storage } from '@google-cloud/storage';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';

/**
 * Adaptador de almacenamiento sobre Google Cloud Storage. Las URLs de descarga
 * son firmadas y requieren el rol `roles/iam.serviceAccountTokenCreator`.
 */
export class GcsFileStorage implements FileStoragePort {
  private readonly bucket;

  constructor(bucketName: string, storage: Storage = new Storage()) {
    this.bucket = storage.bucket(bucketName);
  }

  async put(key: string, data: Buffer, contentType: string): Promise<void> {
    await this.bucket.file(key).save(data, { contentType, resumable: false });
  }

  async get(key: string): Promise<Buffer> {
    const [buffer] = await this.bucket.file(key).download();
    return buffer;
  }

  async getDownloadUrl(key: string, ttlSeconds: number): Promise<string> {
    const [url] = await this.bucket.file(key).getSignedUrl({
      version: 'v4',
      action: 'read',
      expires: Date.now() + ttlSeconds * 1000,
    });
    return url;
  }

  async delete(key: string): Promise<void> {
    await this.bucket.file(key).delete({ ignoreNotFound: true });
  }
}
