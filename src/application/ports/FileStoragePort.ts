/**
 * Puerto de almacenamiento de archivos.
 *
 * El contrato no debe filtrar detalles de Google Cloud Storage: tanto el
 * adaptador local como el de GCS lo implementan de forma intercambiable.
 */
export interface FileStoragePort {
  put(key: string, data: Buffer, contentType: string): Promise<void>;
  get(key: string): Promise<Buffer>;
  getDownloadUrl(key: string, ttlSeconds: number): Promise<string>;
  delete(key: string): Promise<void>;
}
