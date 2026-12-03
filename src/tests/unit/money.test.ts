import { describe, expect, it } from 'vitest';
import { Money } from '../../domain/value-objects/Money';

describe('Money', () => {
  it('crea desde centavos y formatea con dos decimales', () => {
    expect(Money.fromCents(1234).toDecimalString()).toBe('12.34');
    expect(Money.fromCents(5).toDecimalString()).toBe('0.05');
    expect(Money.fromCents(-5).toDecimalString()).toBe('-0.05');
  });

  it('parsea decimales exactos desde string', () => {
    expect(Money.fromDecimalString('12.34').cents).toBe(1234);
    expect(Money.fromDecimalString('1000').cents).toBe(100_000);
    expect(Money.fromDecimalString('1000.5').cents).toBe(100_050);
    expect(Money.fromDecimalString('-12.34').cents).toBe(-1234);
    expect(Money.fromDecimalString('+0.07').cents).toBe(7);
  });

  it('rechaza montos con más de dos decimales o texto inválido', () => {
    expect(() => Money.fromDecimalString('12.345')).toThrow();
    expect(() => Money.fromDecimalString('abc')).toThrow();
    expect(() => Money.fromDecimalString('1.2.3')).toThrow();
    expect(() => Money.fromDecimalString('')).toThrow();
  });

  it('rechaza centavos no enteros o fuera de rango', () => {
    expect(() => Money.fromCents(1.5)).toThrow();
    expect(() => Money.fromCents(100_000_000_000_000)).toThrow();
  });

  it('suma y resta manteniendo la moneda', () => {
    const a = Money.fromDecimalString('10.00');
    const b = Money.fromDecimalString('5.50');

    expect(a.add(b).toDecimalString()).toBe('15.50');
    expect(a.subtract(b).toDecimalString()).toBe('4.50');
    expect(b.subtract(a).toDecimalString()).toBe('-4.50');
  });

  it('no mezcla monedas distintas', () => {
    const usd = Money.fromCents(100, 'USD');
    const eur = Money.fromCents(100, 'EUR');

    expect(() => usd.add(eur)).toThrow(/moneda/i);
    expect(usd.equals(eur)).toBe(false);
  });

  it('multiplica por un entero', () => {
    expect(Money.fromDecimalString('2.50').multiplyByInteger(3).toDecimalString()).toBe('7.50');
    expect(() => Money.fromDecimalString('2.50').multiplyByInteger(1.5)).toThrow();
  });

  it('detecta cero y negativo', () => {
    expect(Money.zero().isZero()).toBe(true);
    expect(Money.fromDecimalString('-0.01').isNegative()).toBe(true);
  });
});
