/**
 * Días de plazo de crédito de un cliente.
 *
 * Debe ser un entero no negativo: los plazos negativos o fraccionarios no
 * tienen sentido de negocio y la base también los rechaza.
 */
export class DiasPlazo {
  private constructor(readonly valor: number) {}

  static crear(valor: number): DiasPlazo {
    if (!Number.isSafeInteger(valor)) {
      throw new Error(`Días de plazo inválidos: debe ser un entero (recibido: ${valor})`);
    }
    if (valor < 0) {
      throw new Error(`Días de plazo inválidos: no puede ser negativo (recibido: ${valor})`);
    }
    return new DiasPlazo(valor);
  }

  equals(other: DiasPlazo): boolean {
    return this.valor === other.valor;
  }

  toString(): string {
    return String(this.valor);
  }
}
