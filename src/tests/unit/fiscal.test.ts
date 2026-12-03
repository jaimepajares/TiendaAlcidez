import { describe, expect, it } from 'vitest';
import {
  calcularDigitoVerificadorDui,
  calcularDigitoVerificadorNit,
  formatearNit,
  validarDui,
  validarIdentificacion,
  validarNit,
  validarNrc,
  validarPasaporte,
} from '../../domain/value-objects/fiscal';

describe('validarNit', () => {
  it('acepta un NIT válido con y sin formato', () => {
    expect(validarNit('0614-050707-104-8')).toBe(true);
    expect(validarNit('06140507071048')).toBe(true);
    expect(validarNit('SV 0614-050707-104-8')).toBe(true);
  });

  it('rechaza un dígito verificador incorrecto', () => {
    expect(validarNit('0614-050707-104-0')).toBe(false);
  });

  it('rechaza longitud o prefijo inválidos', () => {
    expect(validarNit('12345678')).toBe(false);
    expect(validarNit('2614-050707-104-8')).toBe(false);
  });

  it('valida el algoritmo antiguo (secuencial <= 100)', () => {
    expect(calcularDigitoVerificadorNit('0614050707010')).toBe(2);
    expect(validarNit('0614-050707-010-2')).toBe(true);
    expect(validarNit('0614-050707-010-3')).toBe(false);
  });

  it('formatea un NIT compacto', () => {
    expect(formatearNit('06140507071048')).toBe('0614-050707-104-8');
  });
});

describe('validarDui', () => {
  it('acepta DUI válido con y sin guion', () => {
    expect(validarDui('00016297-5')).toBe(true);
    expect(validarDui('000162975')).toBe(true);
    expect(validarDui('00000001-8')).toBe(true);
  });

  it('rechaza dígito verificador incorrecto', () => {
    expect(validarDui('00016297-4')).toBe(false);
    expect(validarDui('12345678-1')).toBe(false);
  });

  it('rechaza longitud inválida', () => {
    expect(validarDui('1234567')).toBe(false);
  });

  it('calcula el dígito verificador', () => {
    expect(calcularDigitoVerificadorDui('00016297')).toBe(5);
  });
});

describe('validarNrc', () => {
  it('acepta de 1 a 8 dígitos', () => {
    expect(validarNrc('01234567')).toBe(true);
    expect(validarNrc('123456-7')).toBe(true);
    expect(validarNrc('1')).toBe(true);
  });

  it('rechaza más de 8 dígitos o texto', () => {
    expect(validarNrc('123456789')).toBe(false);
    expect(validarNrc('ABC')).toBe(false);
    expect(validarNrc('')).toBe(false);
  });
});

describe('validarPasaporte', () => {
  it('valida pasaportes alfanuméricos razonables', () => {
    expect(validarPasaporte('A1234567')).toBe(true);
    expect(validarPasaporte('ab123456')).toBe(true);
    expect(validarPasaporte('AB 123456')).toBe(true);
  });

  it('rechaza valores demasiado cortos o con símbolos', () => {
    expect(validarPasaporte('123')).toBe(false);
    expect(validarPasaporte('AB#12345')).toBe(false);
  });
});

describe('validarIdentificacion', () => {
  it('despacha según el tipo', () => {
    expect(validarIdentificacion('nit', '0614-050707-104-8')).toBe(true);
    expect(validarIdentificacion('dui', '00016297-5')).toBe(true);
    expect(validarIdentificacion('nrc', '01234567')).toBe(true);
    expect(validarIdentificacion('pasaporte', 'A1234567')).toBe(true);
    expect(validarIdentificacion('nit', '00016297-5')).toBe(false);
  });
});
