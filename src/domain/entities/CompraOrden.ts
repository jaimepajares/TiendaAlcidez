import { randomUUID } from 'node:crypto';
import { Money } from '../value-objects/Money';

export const ESTADOS_ORDEN_COMPRA = [
  'borrador',
  'pendiente_aprobacion',
  'aprobado',
  'enviado',
  'parcial',
  'completado',
  'anulado',
] as const;

export type EstadoOrdenCompra = (typeof ESTADOS_ORDEN_COMPRA)[number];

const TRANSICIONES: Record<EstadoOrdenCompra, readonly EstadoOrdenCompra[]> = {
  borrador: ['pendiente_aprobacion', 'anulado'],
  pendiente_aprobacion: ['aprobado', 'anulado'],
  // aprobado puede recibir mercadería directa (parcial/completado) o enviarse primero.
  aprobado: ['enviado', 'parcial', 'completado', 'anulado'],
  enviado: ['parcial', 'completado', 'anulado'],
  parcial: ['completado', 'anulado'],
  completado: [],
  anulado: [],
};

export interface CompraOrdenDetalleInput {
  id?: string;
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento?: string;
  impuestoId?: string | null;
}

export interface CrearCompraOrdenInput {
  id?: string;
  proveedorId: string;
  fecha: string;
  fechaEntregaEsperada?: string | null;
  monedaCodigo?: string;
  observaciones?: string | null;
  detalles: CompraOrdenDetalleInput[];
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface CompraOrdenDetalleSnapshot {
  id: string;
  ordenId: string;
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  impuestoId: string | null;
  subtotal: string;
}

export interface CompraOrdenSnapshot {
  id: string;
  proveedorId: string;
  fecha: string;
  fechaEntregaEsperada: string | null;
  monedaCodigo: string;
  estado: EstadoOrdenCompra;
  observaciones: string | null;
  subtotal: string;
  impuestoTotal: string;
  total: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  detalles: CompraOrdenDetalleSnapshot[];
}

function texto(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}

function normalizarFecha(v: string, campo = 'fecha'): string {
  const n = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error(`La ${campo} debe tener formato YYYY-MM-DD`);
  return n;
}

function normalizarCantidad(v: string): string {
  const n = v.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(n) || Number(n) <= 0) {
    throw new Error('La cantidad debe ser un decimal positivo con hasta 4 decimales');
  }
  return n;
}

function normalizarPrecio(v: string): string {
  const n = v.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(n)) throw new Error('El precio unitario debe ser decimal no negativo');
  return n;
}

function dinero(valor: string): Money {
  return Money.fromDecimalString(valor);
}

function calcularSubtotalLinea(cantidad: string, precioUnitario: string, descuento: string): Money {
  // subtotal = cantidad * precioUnitario - descuento (en moneda, redondeado a centavos)
  const bruto = Math.round(Number(cantidad) * Number(precioUnitario) * 100);
  const brutoMoney = Money.fromCents(bruto);
  const desc = dinero(descuento);
  if (desc.cents > brutoMoney.cents) throw new Error('El descuento no puede exceder el subtotal de la lÃ­nea');
  return brutoMoney.subtract(desc);
}

function normalizarDetalles(
  detalles: CompraOrdenDetalleInput[],
  ordenId: string,
): CompraOrdenDetalleSnapshot[] {
  if (detalles.length === 0) throw new Error('La orden debe tener al menos una lÃ­nea');
  return detalles.map((d) => {
    const itemId = d.itemId?.trim();
    if (!itemId) throw new Error('Cada lÃ­nea debe indicar un Ã­tem');
    const cantidad = normalizarCantidad(d.cantidad);
    const precioUnitario = normalizarPrecio(d.precioUnitario);
    const descuento = dinero(d.descuento ?? '0').toDecimalString();
    const subtotal = calcularSubtotalLinea(cantidad, precioUnitario, descuento).toDecimalString();
    return {
      id: d.id ?? randomUUID(),
      ordenId,
      itemId,
      cantidad,
      precioUnitario,
      descuento,
      impuestoId: d.impuestoId ?? null,
      subtotal,
    };
  });
}

function calcularTotales(detalles: CompraOrdenDetalleSnapshot[]) {
  let subtotal = Money.zero();
  for (const d of detalles) subtotal = subtotal.add(dinero(d.subtotal));
  // Impuesto total se calcula en T14/T16 segÃºn impuesto; por ahora 0, pero la estructura existe.
  const impuestoTotal = Money.zero();
  const total = subtotal.add(impuestoTotal);
  return {
    subtotal: subtotal.toDecimalString(),
    impuestoTotal: impuestoTotal.toDecimalString(),
    total: total.toDecimalString(),
  };
}

export class CompraOrden {
  readonly id: string;
  readonly proveedorId: string;
  readonly fecha: string;
  readonly fechaEntregaEsperada: string | null;
  readonly monedaCodigo: string;
  readonly estado: EstadoOrdenCompra;
  readonly observaciones: string | null;
  readonly subtotal: Money;
  readonly impuestoTotal: Money;
  readonly total: Money;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly detalles: readonly CompraOrdenDetalleSnapshot[];

  private constructor(s: CompraOrdenSnapshot) {
    this.id = s.id;
    this.proveedorId = s.proveedorId;
    this.fecha = s.fecha;
    this.fechaEntregaEsperada = s.fechaEntregaEsperada;
    this.monedaCodigo = s.monedaCodigo;
    this.estado = s.estado;
    this.observaciones = s.observaciones;
    this.subtotal = dinero(s.subtotal);
    this.impuestoTotal = dinero(s.impuestoTotal);
    this.total = dinero(s.total);
    this.createdAt = s.createdAt;
    this.updatedAt = s.updatedAt;
    this.createdBy = s.createdBy;
    this.updatedBy = s.updatedBy;
    this.detalles = s.detalles;
    this.validar();
  }

  static crear(input: CrearCompraOrdenInput): CompraOrden {
    const ahora = new Date();
    const id = input.id ?? randomUUID();
    const proveedorId = input.proveedorId?.trim();
    if (!proveedorId) throw new Error('La orden requiere proveedor');
    const detalles = normalizarDetalles(input.detalles, id);
    const totales = calcularTotales(detalles);
    return new CompraOrden({
      id,
      proveedorId,
      fecha: normalizarFecha(input.fecha),
      fechaEntregaEsperada: input.fechaEntregaEsperada ? normalizarFecha(input.fechaEntregaEsperada, 'fecha de entrega esperada') : null,
      monedaCodigo: (input.monedaCodigo ?? 'USD').trim().toUpperCase(),
      estado: 'borrador',
      observaciones: texto(input.observaciones),
      ...totales,
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: input.createdBy ?? null,
      updatedBy: input.updatedBy ?? null,
      detalles,
    });
  }

  static rehidratar(s: CompraOrdenSnapshot): CompraOrden {
    return new CompraOrden({
      ...s,
      fecha: normalizarFecha(s.fecha),
      fechaEntregaEsperada: s.fechaEntregaEsperada
        ? normalizarFecha(s.fechaEntregaEsperada, 'fecha de entrega esperada')
        : null,
      observaciones: texto(s.observaciones),
      detalles: s.detalles.map((d) => ({
        ...d,
        cantidad: normalizarCantidad(d.cantidad),
        precioUnitario: normalizarPrecio(d.precioUnitario),
        descuento: dinero(d.descuento).toDecimalString(),
      })),
    });
  }

  actualizarBorrador(input: {
    proveedorId?: string;
    fecha?: string;
    fechaEntregaEsperada?: string | null;
    monedaCodigo?: string;
    observaciones?: string | null;
    detalles?: CompraOrdenDetalleInput[];
    updatedBy?: string | null;
  }): CompraOrden {
    if (this.estado !== 'borrador') throw new Error('Solo una orden en borrador puede editarse');
    const s = this.toSnapshot();
    const detalles = input.detalles ? normalizarDetalles(input.detalles, this.id) : s.detalles.map((d) => ({ ...d }));
    const totales = calcularTotales(detalles);
    return new CompraOrden({
      ...s,
      proveedorId: input.proveedorId?.trim() || s.proveedorId,
      fecha: input.fecha ? normalizarFecha(input.fecha) : s.fecha,
      fechaEntregaEsperada:
        input.fechaEntregaEsperada !== undefined
          ? (input.fechaEntregaEsperada ? normalizarFecha(input.fechaEntregaEsperada, 'fecha de entrega esperada') : null)
          : s.fechaEntregaEsperada,
      monedaCodigo: (input.monedaCodigo ?? s.monedaCodigo).trim().toUpperCase(),
      observaciones: input.observaciones !== undefined ? texto(input.observaciones) : s.observaciones,
      ...totales,
      updatedAt: new Date(),
      updatedBy: input.updatedBy !== undefined ? input.updatedBy : s.updatedBy,
      detalles,
    });
  }

  transicionar(estado: EstadoOrdenCompra, updatedBy?: string | null): CompraOrden {
    if (!ESTADOS_ORDEN_COMPRA.includes(estado)) throw new Error(`Estado de orden invÃ¡lido: "${estado}"`);
    const permitidos = TRANSICIONES[this.estado];
    if (!permitidos.includes(estado)) throw new Error(`No se puede pasar de ${this.estado} a ${estado}`);
    const s = this.toSnapshot();
    return new CompraOrden({ ...s, estado, updatedAt: new Date(), updatedBy: updatedBy !== undefined ? updatedBy : s.updatedBy });
  }

  toSnapshot(): CompraOrdenSnapshot {
    return {
      id: this.id,
      proveedorId: this.proveedorId,
      fecha: this.fecha,
      fechaEntregaEsperada: this.fechaEntregaEsperada,
      monedaCodigo: this.monedaCodigo,
      estado: this.estado,
      observaciones: this.observaciones,
      subtotal: this.subtotal.toDecimalString(),
      impuestoTotal: this.impuestoTotal.toDecimalString(),
      total: this.total.toDecimalString(),
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
      detalles: this.detalles.map((d) => ({ ...d })),
    };
  }

  private validar(): void {
    if (!ESTADOS_ORDEN_COMPRA.includes(this.estado)) throw new Error(`Estado de orden invÃ¡lido: "${this.estado}"`);
    if (!this.proveedorId) throw new Error('La orden requiere proveedor');
    if (this.detalles.length === 0) throw new Error('La orden debe tener al menos una lÃ­nea');
    if (!/^[A-Z]{3}$/.test(this.monedaCodigo)) throw new Error('Moneda invÃ¡lida');
  }
}

