import { randomUUID } from 'node:crypto';

export interface CompraRecepcionDetalleInput {
  id?: string;
  ordenDetalleId: string;
  cantidadRecibida: string;
}

export interface CrearCompraRecepcionInput {
  id?: string;
  ordenId: string;
  fecha: string;
  observaciones?: string | null;
  detalles: CompraRecepcionDetalleInput[];
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface CompraRecepcionDetalleSnapshot {
  id: string;
  recepcionId: string;
  ordenDetalleId: string;
  cantidadRecibida: string;
}

export interface CompraRecepcionSnapshot {
  id: string;
  ordenId: string;
  fecha: string;
  observaciones: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  detalles: CompraRecepcionDetalleSnapshot[];
}

function texto(valor: string | null | undefined): string | null {
  const normalizado = valor?.trim();
  return normalizado ? normalizado : null;
}

function normalizarFecha(valor: string): string {
  const normalizado = valor.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizado)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD');
  }
  return normalizado;
}

function normalizarCantidad(valor: string): string {
  const normalizado = valor.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(normalizado) || Number(normalizado) <= 0) {
    throw new Error('La cantidad recibida debe ser un decimal positivo con hasta 4 decimales');
  }
  return normalizado;
}

function normalizarDetalles(
  detalles: CompraRecepcionDetalleInput[],
  recepcionId: string,
): CompraRecepcionDetalleSnapshot[] {
  if (detalles.length === 0) {
    throw new Error('La recepción debe tener al menos un detalle');
  }
  return detalles.map((d) => {
    const ordenDetalleId = d.ordenDetalleId?.trim();
    if (!ordenDetalleId) throw new Error('Cada detalle debe indicar la línea de la orden');
    return {
      id: d.id ?? randomUUID(),
      recepcionId,
      ordenDetalleId,
      cantidadRecibida: normalizarCantidad(d.cantidadRecibida),
    };
  });
}

/** Recepción de mercadería ligada a una orden de compra (T15). */
export class CompraRecepcion {
  readonly id: string;
  readonly ordenId: string;
  readonly fecha: string;
  readonly observaciones: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly detalles: readonly CompraRecepcionDetalleSnapshot[];

  private constructor(snapshot: CompraRecepcionSnapshot) {
    this.id = snapshot.id;
    this.ordenId = snapshot.ordenId;
    this.fecha = snapshot.fecha;
    this.observaciones = snapshot.observaciones;
    this.createdAt = snapshot.createdAt;
    this.updatedAt = snapshot.updatedAt;
    this.createdBy = snapshot.createdBy;
    this.updatedBy = snapshot.updatedBy;
    this.detalles = snapshot.detalles;
    this.validar();
  }

  static crear(input: CrearCompraRecepcionInput): CompraRecepcion {
    const ahora = new Date();
    const id = input.id ?? randomUUID();
    const ordenId = input.ordenId?.trim();
    if (!ordenId) throw new Error('La recepción requiere una orden de compra');
    return new CompraRecepcion({
      id,
      ordenId,
      fecha: normalizarFecha(input.fecha),
      observaciones: texto(input.observaciones),
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: input.createdBy ?? null,
      updatedBy: input.updatedBy ?? null,
      detalles: normalizarDetalles(input.detalles, id),
    });
  }

  static rehidratar(snapshot: CompraRecepcionSnapshot): CompraRecepcion {
    return new CompraRecepcion({
      ...snapshot,
      fecha: normalizarFecha(snapshot.fecha),
      observaciones: texto(snapshot.observaciones),
      detalles: snapshot.detalles.map((d) => ({
        ...d,
        cantidadRecibida: normalizarCantidad(d.cantidadRecibida),
      })),
    });
  }

  toSnapshot(): CompraRecepcionSnapshot {
    return {
      id: this.id,
      ordenId: this.ordenId,
      fecha: this.fecha,
      observaciones: this.observaciones,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
      detalles: this.detalles.map((d) => ({ ...d })),
    };
  }

  private validar(): void {
    if (!this.ordenId) throw new Error('La recepción requiere una orden de compra');
    if (this.detalles.length === 0) throw new Error('La recepción debe tener al menos un detalle');
  }
}
