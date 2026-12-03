/**
 * Validadores de identificadores fiscales de El Salvador.
 *
 * - NIT: 14 dígitos. Algoritmo replicado de python-stdnum (`stdnum/sv/nit.py`),
 *   que distingue NIT "viejo" (secuencial <= 100) y "nuevo".
 * - DUI: 9 dígitos (módulo 10, pesos 9..2). Homologado como NIT para personas
 *   naturales desde 2022.
 * - NRC: 1..8 dígitos sin checksum público (esquema DTE oficial). Solo formato.
 * - Pasaporte: sin checksum universal. Solo formato alfanumérico.
 *
 * Las funciones `validarX` aceptan el valor con o sin formato (guiones,
 * espacios y prefijo `SV`) y devuelven `boolean`. Los `calcularDigitoVerificadorX`
 * devuelven el dígito verificador esperado y lanzan ante una entrada malformada.
 */

const PESOS_NIT_VIEJO = [14, 13, 12, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2] as const;
const PESOS_NIT_NUEVO = [2, 7, 6, 5, 4, 3, 2, 7, 6, 5, 4, 3, 2] as const;

/** Quita espacios, guiones y prefijo `SV`; devuelve el valor en mayúsculas. */
export function normalizarNit(valor: string): string {
  return valor
    .trim()
    .toUpperCase()
    .replace(/^SV/, '')
    .replace(/[\s-]/g, '');
}

export function normalizarDui(valor: string): string {
  return valor.trim().replace(/[\s-]/g, '');
}

export function normalizarNrc(valor: string): string {
  return valor.trim().replace(/[\s-]/g, '');
}

export function normalizarPasaporte(valor: string): string {
  return valor.trim().toUpperCase().replace(/[\s-]/g, '');
}

function sumarProductos(digitos: string, pesos: readonly number[]): number {
  let total = 0;
  for (let i = 0; i < pesos.length; i += 1) {
    total += Number(digitos[i]) * pesos[i]!;
  }
  return total;
}

/**
 * Calcula el dígito verificador del NIT a partir de sus 13 primeros dígitos.
 * Replica exactamente la lógica de python-stdnum.
 */
export function calcularDigitoVerificadorNit(cuerpo13: string): number {
  if (!/^\d{13}$/.test(cuerpo13)) {
    throw new Error(`Cuerpo de NIT inválido: se esperaban 13 dígitos (recibido: "${cuerpo13}")`);
  }

  const secuencial = Number(cuerpo13.slice(10, 13));

  if (secuencial <= 100) {
    const total = sumarProductos(cuerpo13, PESOS_NIT_VIEJO);
    return (total % 11) % 10;
  }

  const total = sumarProductos(cuerpo13, PESOS_NIT_NUEVO);
  return ((11 - (total % 11)) % 11) % 10;
}

export function validarNit(valor: string): boolean {
  const nit = normalizarNit(valor);
  if (!/^\d{14}$/.test(nit)) return false;

  const primerDigito = nit[0];
  if (primerDigito !== '0' && primerDigito !== '1' && primerDigito !== '9') return false;

  return Number(nit[13]) === calcularDigitoVerificadorNit(nit.slice(0, 13));
}

/** Presenta un NIT compacto en formato `XXXX-XXXXXX-XXX-X`. */
export function formatearNit(valor: string): string {
  const nit = normalizarNit(valor);
  if (!/^\d{14}$/.test(nit)) {
    throw new Error(`NIT inválido para formatear: "${valor}"`);
  }
  return `${nit.slice(0, 4)}-${nit.slice(4, 10)}-${nit.slice(10, 13)}-${nit.slice(13)}`;
}

/**
 * Calcula el dígito verificador del DUI a partir de sus 8 primeros dígitos.
 * Módulo 10 con pesos descendentes 9..2.
 */
export function calcularDigitoVerificadorDui(cuerpo8: string): number {
  if (!/^\d{8}$/.test(cuerpo8)) {
    throw new Error(`Cuerpo de DUI inválido: se esperaban 8 dígitos (recibido: "${cuerpo8}")`);
  }

  let total = 0;
  for (let i = 0; i < 8; i += 1) {
    total += Number(cuerpo8[i]) * (9 - i);
  }
  return (10 - (total % 10)) % 10;
}

export function validarDui(valor: string): boolean {
  const dui = normalizarDui(valor);
  if (!/^\d{9}$/.test(dui)) return false;
  return Number(dui[8]) === calcularDigitoVerificadorDui(dui.slice(0, 8));
}

/** Presenta un DUI compacto en formato `XXXXXXXX-X`. */
export function formatearDui(valor: string): string {
  const dui = normalizarDui(valor);
  if (!/^\d{9}$/.test(dui)) {
    throw new Error(`DUI inválido para formatear: "${valor}"`);
  }
  return `${dui.slice(0, 8)}-${dui.slice(8)}`;
}

/**
 * El NRC no tiene dígito verificador público: el esquema DTE oficial lo define
 * como 1..8 dígitos sin guiones (`^[0-9]{1,8}$`). Se valida solo el formato.
 */
export function validarNrc(valor: string): boolean {
  return /^\d{1,8}$/.test(normalizarNrc(valor));
}

/**
 * Los números de pasaporte no tienen checksum universal (el dígito de control
 * de ICAO 9303 aplica a la MRZ, no al número como se digita). Se valida un
 * formato alfanumérico razonable.
 */
export function validarPasaporte(valor: string): boolean {
  return /^[A-Z0-9]{5,20}$/.test(normalizarPasaporte(valor));
}

export type TipoIdentificacion = 'nit' | 'dui' | 'nrc' | 'pasaporte';

/** Despacha la validación según el tipo de identificador fiscal. */
export function validarIdentificacion(tipo: TipoIdentificacion, valor: string): boolean {
  switch (tipo) {
    case 'nit':
      return validarNit(valor);
    case 'dui':
      return validarDui(valor);
    case 'nrc':
      return validarNrc(valor);
    case 'pasaporte':
      return validarPasaporte(valor);
  }
}
