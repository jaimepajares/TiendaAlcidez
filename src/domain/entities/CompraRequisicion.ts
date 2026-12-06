import { randomUUID } from 'node:crypto';

export const ESTADOS_REQUISICION = [
  'borrador',
  'pendiente_aprobacion',
  'aprobado',
  'anulado',
] as const;

export type EstadoRequisicion = (typeof ESTADOS_REQUISICION)[number];

const TRANSICIONES: Record<EstadoRequisicion, readonly EstadoRequisicion[]> = {
  borrador: ['pendiente_aprobacion', 'anulado'],
  pendiente_aprobacion: ['aprobado', 'anulado'],
  aprobado: [],
  anulado: [],
};

export interface CompraRequisicionDetalleInput {
  id?: string;
  itemId: string;
  cantidad: string;
  observaciones?: string | null;
}

export interface CrearCompraRequisicionInput {
  id?: string;
  fecha: string;
  observaciones?: string | null;
  detalles: CompraRequisicionDetalleInput[];
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface CompraRequisicionDetalleSnapshot {
  id: string;
  requisicionId: string;
  itemId: string;
  cantidad: string;
  observaciones: string | null;
}

export interface CompraRequisicionSnapshot {
  id: string;
  fecha: string;
  estado: EstadoRequisicion;
  observaciones: string | null;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  detalles: CompraRequisicionDetalleSnapshot[];
}

function texto(valor: string | null | undefined): string | null {
  const normalizado = valor?.trim();
  return normalizado ? normalizado : null;
}

function normalizarCantidad(valor: string): string {
  const normalizado = valor.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(normalizado) || Number(normalizado) <= 0) {
    throw new Error('La cantidad debe ser un decimal positivo con hasta 4 decimales');
  }
  return normalizado;
}

function normalizarFecha(valor: string): string {
  const normalizado = valor.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(normalizado)) {
    throw new Error('La fecha debe tener formato YYYY-MM-DD');
  }
  return normalizado;
}

function validarDetalles(
  detalles: CompraRequisicionDetalleInput[],
  requisicionId: string,
): CompraRequisicionDetalleSnapshot[] {
  if (detalles.length === 0) {
    throw new Error('La requisición debe tener al menos un detalle');
  }
  return detalles.map((d) => {
    const itemId = d.itemId?.trim();
    if (!itemId) throw new Error('Cada detalle debe indicar un ítem');
    return {
      id: d.id ?? randomUUID(),
      requisicionId,
      itemId,
      cantidad: normalizarCantidad(d.cantidad),
      observaciones: texto(d.observaciones),
    };
  });
}

/**
 * Requisición de compra (T11).
 *
 * Controla el ciclo borrador → pendiente_aprobacion → aprobado/anulado.
 */
export class CompraRequisicion {
  readonly id: string;
  readonly fecha: string;
  readonly estado: EstadoRequisicion;
  readonly observaciones: string | null;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly detalles: readonly CompraRequisicionDetalleSnapshot[];

  private constructor(snapshot: CompraRequisicionSnapshot) {
    this.id = snapshot.id;
    this.fecha = snapshot.fecha;
    this.estado = snapshot.estado;
    this.observaciones = snapshot.observaciones;
    this.createdAt = snapshot.createdAt;
    this.updatedAt = snapshot.updatedAt;
    this.createdBy = snapshot.createdBy;
    this.updatedBy = snapshot.updatedBy;
    this.detalles = snapshot.detalles;
    this.validar();
  }

  static crear(input: CrearCompraRequisicionInput): CompraRequisicion {
    const ahora = new Date();
    const id = input.id ?? randomUUID();
    return new CompraRequisicion({
      id,
      fecha: normalizarFecha(input.fecha),
      estado: 'borrador',
      observaciones: texto(input.observaciones),
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: input.createdBy ?? null,
      updatedBy: input.updatedBy ?? null,
      detalles: validarDetalles(input.detalles, id),
    });
  }

  static rehidratar(snapshot: CompraRequisicionSnapshot): CompraRequisicion {
    return new CompraRequisicion({
      ...snapshot,
      fecha: normalizarFecha(snapshot.fecha),
      observaciones: texto(snapshot.observaciones),
      detalles: snapshot.detalles.map((d) => ({
        ...d,
        cantidad: normalizarCantidad(d.cantidad),
        observaciones: texto(d.observaciones),
      })),
    });
  }

  actualizarBorrador(input: {
    fecha?: string;
    observaciones?: string | null;
    detalles?: CompraRequisicionDetalleInput[];
    updatedBy?: string | null;
  }): CompraRequisicion {
    if (this.estado !== 'borrador') {
      throw new Error('Solo una requisición en borrador puede editarse');
    }
    const snapshot = this.toSnapshot();
    return new CompraRequisicion({
      ...snapshot,
      fecha: input.fecha ? normalizarFecha(input.fecha) : snapshot.fecha,
      observaciones:
        input.observaciones !== undefined ? texto(input.observaciones) : snapshot.observaciones,
      detalles: input.detalles
        ? validarDetalles(input.detalles, this.id)
        : snapshot.detalles.map((d) => ({ ...d })),
      updatedAt: new Date(),
      updatedBy: input.updatedBy !== undefined ? input.updatedBy : snapshot.updatedBy,
    });
  }

  transicionar(estado: EstadoRequisicion, updatedBy?: string | null): CompraRequisicion {
    if (!ESTADOS_REQUISICION.includes(estado)) {
      throw new Error(`Estado de requisición inválido: "${estado}"`);
    }
    const permitidos = TRANSICIONES[this.estado];
    if (!permitidos.includes(estado)) {
      throw new Error(`No se puede pasar de ${this.estado} a ${estado}`);
    }
    const snapshot = this.toSnapshot();
    return new CompraRequisicion({
      ...snapshot,
      estado,
      updatedAt: new Date(),
      updatedBy: updatedBy !== undefined ? updatedBy : snapshot.updatedBy,
    });
  }

  toSnapshot(): CompraRequisicionSnapshot {
    return {
      id: this.id,
      fecha: this.fecha,
      estado: this.estado,
      observaciones: this.observaciones,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
      detalles: this.detalles.map((d) => ({ ...d })),
    };
  }

  private validar(): void {
    if (!ESTADOS_REQUISICION.includes(this.estado)) {
      throw new Error(`Estado de requisición inválido: "${this.estado}"`);
    }
    if (this.detalles.length === 0) {
      throw new Error('La requisición debe tener al menos un detalle');
    }
  }
}
