import { createCipheriv, createDecipheriv, createHmac, createHash } from 'node:crypto';
import type { CryptoPort } from '../../application/ports/CryptoPort';

const PREFIJO = 'v1';
const ALGORITMO = 'aes-256-gcm';

/**
 * Cifrado AES-256-GCM determinista para datos con restricciones de unicidad.
 *
 * PostgreSQL guarda el número de cuenta cifrado y el índice único
 * `(proveedor_id, numero_cuenta, banco_id)` opera sobre ese valor. Un IV
 * aleatorio haría que el mismo número produjera textos distintos y rompería la
 * unicidad, por eso el IV se deriva con HMAC del texto plano y de la clave.
 * Esto revela igualdad entre cuentas (necesario aquí), no el contenido.
 *
 * Formato: `v1.<iv_b64url>.<tag_b64url>.<cifrado_b64url>`.
 */
export class AesGcmCrypto implements CryptoPort {
  private readonly llave: Buffer;

  constructor(secreto: string) {
    if (!secreto) {
      throw new Error('La clave de cifrado no puede estar vacía');
    }
    // Deriva 32 bytes sin importar el largo o formato del secreto configurado.
    this.llave = createHash('sha256').update(secreto, 'utf8').digest();
  }

  cifrar(textoPlano: string): string {
    const iv = this.derivarIv(textoPlano);
    const cipher = createCipheriv(ALGORITMO, this.llave, iv);
    const cifrado = Buffer.concat([cipher.update(textoPlano, 'utf8'), cipher.final()]);
    const tag = cipher.getAuthTag();

    return [
      PREFIJO,
      iv.toString('base64url'),
      tag.toString('base64url'),
      cifrado.toString('base64url'),
    ].join('.');
  }

  descifrar(textoCifrado: string): string {
    const partes = textoCifrado.split('.');
    if (partes.length !== 4 || partes[0] !== PREFIJO) {
      throw new Error('Texto cifrado con formato inválido');
    }

    const [, ivB64, tagB64, datoB64] = partes;
    if (!ivB64 || !tagB64 || !datoB64) {
      throw new Error('Texto cifrado incompleto');
    }

    const decipher = createDecipheriv(ALGORITMO, this.llave, Buffer.from(ivB64, 'base64url'));
    decipher.setAuthTag(Buffer.from(tagB64, 'base64url'));

    return Buffer.concat([
      decipher.update(Buffer.from(datoB64, 'base64url')),
      decipher.final(),
    ]).toString('utf8');
  }

  private derivarIv(textoPlano: string): Buffer {
    return createHmac('sha256', this.llave).update(textoPlano, 'utf8').digest().subarray(0, 12);
  }
}
