import { describe, expect, it } from 'vitest';
import { AesGcmCrypto } from '../../infrastructure/crypto/AesGcmCrypto';

const crypto = new AesGcmCrypto('clave-de-prueba-suficientemente-larga');

describe('AesGcmCrypto', () => {
  it('cifra y descifra sin perder el valor original', () => {
    const cifrado = crypto.cifrar('000123456');

    expect(cifrado).not.toBe('000123456');
    expect(cifrado).toMatch(/^v1\./);
    expect(crypto.descifrar(cifrado)).toBe('000123456');
  });

  it('es determinista para conservar la unicidad en la base', () => {
    expect(crypto.cifrar('000123456')).toBe(crypto.cifrar('000123456'));
    expect(crypto.cifrar('000123456')).not.toBe(crypto.cifrar('000999999'));
  });

  it('rechaza un texto cifrado con otra clave o con formato inválido', () => {
    const otro = new AesGcmCrypto('otra-clave-de-prueba-suficientemente-larga');

    expect(() => otro.descifrar(crypto.cifrar('000123456'))).toThrow();
    expect(() => crypto.descifrar('plano')).toThrow('formato inválido');
  });

  it('exige una clave no vacía', () => {
    expect(() => new AesGcmCrypto('')).toThrow('no puede estar vacía');
  });
});
