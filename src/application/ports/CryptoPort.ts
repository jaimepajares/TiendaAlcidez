/**
 * Cifrado simétrico de datos sensibles en reposo (T8 de
 * `Docs/plan_implementacion.md`).
 *
 * Se usa para números de cuenta bancaria de proveedores. El dominio y la API
 * trabajan con texto plano; el repositorio cifra antes de persistir y descifra
 * al leer.
 */
export interface CryptoPort {
  cifrar(textoPlano: string): string;
  descifrar(textoCifrado: string): string;
}
