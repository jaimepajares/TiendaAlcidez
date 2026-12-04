import {
  normalizarDui,
  normalizarNit,
  normalizarNrc,
  normalizarPasaporte,
  validarDui,
  validarNit,
  validarNrc,
  validarPasaporte,
} from './fiscal';

function normalizarYValidar(
  valor: string,
  normalizar: (input: string) => string,
  validar: (input: string) => boolean,
  etiqueta: string,
): string {
  const normalizado = normalizar(valor);
  if (!validar(normalizado)) {
    throw new Error(`${etiqueta} inválido: "${valor}"`);
  }
  return normalizado;
}

/**
 * Identificadores fiscales de El Salvador como value objects.
 *
 * Normalizan y validan su formato al construirse (D2 de
 * `Docs/modelo_datos_v2.md`). Nunca se persiste el valor sin normalizar.
 */
export class Nit {
  private constructor(readonly valor: string) {}

  static crear(valor: string): Nit {
    return new Nit(normalizarYValidar(valor, normalizarNit, validarNit, 'NIT'));
  }

  equals(other: Nit): boolean {
    return this.valor === other.valor;
  }

  toString(): string {
    return this.valor;
  }
}

export class Nrc {
  private constructor(readonly valor: string) {}

  static crear(valor: string): Nrc {
    return new Nrc(normalizarYValidar(valor, normalizarNrc, validarNrc, 'NRC'));
  }

  equals(other: Nrc): boolean {
    return this.valor === other.valor;
  }

  toString(): string {
    return this.valor;
  }
}

export class Dui {
  private constructor(readonly valor: string) {}

  static crear(valor: string): Dui {
    return new Dui(normalizarYValidar(valor, normalizarDui, validarDui, 'DUI'));
  }

  equals(other: Dui): boolean {
    return this.valor === other.valor;
  }

  toString(): string {
    return this.valor;
  }
}

export class Pasaporte {
  private constructor(readonly valor: string) {}

  static crear(valor: string): Pasaporte {
    return new Pasaporte(
      normalizarYValidar(valor, normalizarPasaporte, validarPasaporte, 'Pasaporte'),
    );
  }

  equals(other: Pasaporte): boolean {
    return this.valor === other.valor;
  }

  toString(): string {
    return this.valor;
  }
}
