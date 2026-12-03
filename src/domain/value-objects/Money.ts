const MAX_CENTS = 99_999_999_999_999; // numeric(14,2): 12 dígitos enteros + 2 decimales
const DEFAULT_CURRENCY = 'USD';
const CURRENCY_PATTERN = /^[A-Z]{3}$/;

/**
 * Value Object de dinero.
 *
 * Se guarda en **centavos enteros** para evitar errores de punto flotante
 * (D1 de `Docs/modelo_datos_v2.md`). La columna `numeric(14,2)` de PostgreSQL
 * se traduce explícitamente en el borde de persistencia; el dominio nunca
 * opera con decimales binarios.
 *
 * Moneda funcional asumida: USD (supuesto A2). La moneda viaja como metadato.
 */
export class Money {
  readonly cents: number;
  readonly currency: string;

  private constructor(cents: number, currency: string) {
    this.cents = cents;
    this.currency = currency;
  }

  static zero(currency: string = DEFAULT_CURRENCY): Money {
    return Money.fromCents(0, currency);
  }

  static fromCents(cents: number, currency: string = DEFAULT_CURRENCY): Money {
    if (!Number.isSafeInteger(cents)) {
      throw new Error(`Monto en centavos inválido: debe ser un entero seguro (recibido: ${cents})`);
    }
    if (Math.abs(cents) > MAX_CENTS) {
      throw new Error(
        `Monto fuera de rango para numeric(14,2): ${cents} centavos excede ${MAX_CENTS}`,
      );
    }
    return new Money(cents, Money.normalizeCurrency(currency));
  }

  /**
   * Crea un monto a partir de un string decimal (acepta hasta 2 decimales).
   * No usa `parseFloat`: convierte por manipulación de string para no perder
   * precisión. Acepta signo `+`/`-`, enteros y hasta dos decimales.
   */
  static fromDecimalString(value: string, currency: string = DEFAULT_CURRENCY): Money {
    const match = /^([+-])?(\d+)(?:\.(\d{1,2}))?$/.exec(value.trim());
    if (!match) {
      throw new Error(`Monto inválido: "${value}"`);
    }

    const sign = match[1] === '-' ? -1 : 1;
    const whole = match[2] ?? '0';
    const fraction = (match[3] ?? '').padEnd(2, '0');
    const cents = sign * (Number(whole) * 100 + Number(fraction));

    return Money.fromCents(cents, currency);
  }

  add(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.cents + other.cents, this.currency);
  }

  subtract(other: Money): Money {
    this.assertSameCurrency(other);
    return Money.fromCents(this.cents - other.cents, this.currency);
  }

  /** Multiplica por un factor entero (cantidades, unidades). */
  multiplyByInteger(factor: number): Money {
    if (!Number.isSafeInteger(factor)) {
      throw new Error(`Factor inválido: debe ser un entero seguro (recibido: ${factor})`);
    }
    return Money.fromCents(this.cents * factor, this.currency);
  }

  equals(other: Money): boolean {
    return this.currency === other.currency && this.cents === other.cents;
  }

  isZero(): boolean {
    return this.cents === 0;
  }

  isNegative(): boolean {
    return this.cents < 0;
  }

  /** Representación decimal canónica con exactamente dos decimales. */
  toDecimalString(): string {
    const sign = this.cents < 0 ? '-' : '';
    const absolute = Math.abs(this.cents);
    const whole = Math.floor(absolute / 100);
    const fraction = (absolute % 100).toString().padStart(2, '0');
    return `${sign}${whole}.${fraction}`;
  }

  toString(): string {
    return `${this.toDecimalString()} ${this.currency}`;
  }

  private assertSameCurrency(other: Money): void {
    if (this.currency !== other.currency) {
      throw new Error(
        `No se pueden operar montos en monedas distintas: ${this.currency} vs ${other.currency}`,
      );
    }
  }

  private static normalizeCurrency(currency: string): string {
    const normalized = currency.trim().toUpperCase();
    if (!CURRENCY_PATTERN.test(normalized)) {
      throw new Error(`Código de moneda inválido: "${currency}"`);
    }
    return normalized;
  }
}
