import { randomUUID } from 'node:crypto';
import { Money } from '../value-objects/Money';

export const ESTADOS_FACTURA_COMPRA = [
  'borrador',
  'aprobado',
  'anulado',
  'revision_discrepancia',
] as const;

export type EstadoFacturaCompra = (typeof ESTADOS_FACTURA_COMPRA)[number];

export interface CompraFacturaDetalleInput {
  id?: string;
  ordenDetalleId: string;
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento?: string;
  impuestoId?: string | null;
}

export interface CrearCompraFacturaInput {
  id?: string;
  proveedorId: string;
  numeroFacturaProveedor: string;
  fechaEmision: string;
  fechaVencimiento?: string | null;
  monedaCodigo?: string;
  observaciones?: string | null;
  detalles: CompraFacturaDetalleInput[];
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface CompraFacturaDetalleSnapshot {
  id: string;
  facturaId: string;
  ordenDetalleId: string;
  itemId: string;
  cantidad: string;
  precioUnitario: string;
  descuento: string;
  impuestoId: string | null;
  subtotal: string;
}

export interface CompraFacturaSnapshot {
  id: string;
  proveedorId: string;
  numeroFacturaProveedor: string;
  fechaEmision: string;
  fechaVencimiento: string | null;
  monedaCodigo: string;
  estado: EstadoFacturaCompra;
  observaciones: string | null;
  subtotal: string;
  impuestoTotal: string;
  total: string;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
  detalles: CompraFacturaDetalleSnapshot[];
}

function texto(v: string | null | undefined): string | null {
  const t = v?.trim();
  return t ? t : null;
}
function normalizarFecha(v: string, campo = 'fecha de emisión'): string {
  const n = v.trim();
  if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error(`La ${campo} debe tener formato YYYY-MM-DD`);
  return n;
}
function normalizarCantidad(v: string): string {
  const n = v.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(n) || Number(n) <= 0) throw new Error('La cantidad debe ser un decimal positivo con hasta 4 decimales');
  return n;
}
function normalizarPrecio(v: string): string {
  const n = v.trim();
  if (!/^\d+(\.\d{1,4})?$/.test(n)) throw new Error('El precio unitario debe ser decimal no negativo');
  return n;
}
function dinero(valor: string): Money { return Money.fromDecimalString(valor); }
function calcularSubtotalLinea(cantidad: string, precioUnitario: string, descuento: string): Money {
  const bruto = Math.round(Number(cantidad) * Number(precioUnitario) * 100);
  const brutoMoney = Money.fromCents(bruto);
  const desc = dinero(descuento);
  if (desc.cents > brutoMoney.cents) throw new Error('El descuento no puede exceder el subtotal de la línea');
  return brutoMoney.subtract(desc);
}
function normalizarDetalles(detalles: CompraFacturaDetalleInput[], facturaId: string): CompraFacturaDetalleSnapshot[] {
  if (detalles.length === 0) throw new Error('La factura debe tener al menos una línea');
  return detalles.map((d) => {
    const ordenDetalleId = d.ordenDetalleId?.trim();
    if (!ordenDetalleId) throw new Error('Cada línea de factura debe indicar la línea de OC');
    const itemId = d.itemId?.trim();
    if (!itemId) throw new Error('Cada línea debe indicar un ítem');
    const cantidad = normalizarCantidad(d.cantidad);
    const precioUnitario = normalizarPrecio(d.precioUnitario);
    const descuento = dinero(d.descuento ?? '0').toDecimalString();
    const subtotal = calcularSubtotalLinea(cantidad, precioUnitario, descuento).toDecimalString();
    return { id: d.id ?? randomUUID(), facturaId, ordenDetalleId, itemId, cantidad, precioUnitario, descuento, impuestoId: d.impuestoId ?? null, subtotal };
  });
}
function calcularTotales(detalles: CompraFacturaDetalleSnapshot[]) {
  let subtotal = Money.zero();
  for (const d of detalles) subtotal = subtotal.add(dinero(d.subtotal));
  const impuestoTotal = Money.zero();
  return { subtotal: subtotal.toDecimalString(), impuestoTotal: impuestoTotal.toDecimalString(), total: subtotal.add(impuestoTotal).toDecimalString() };
}

/** Factura de proveedor (T16). El estado lo determina el matching (RN-COM-01). */
export class CompraFactura {
  readonly id: string;
  readonly proveedorId: string;
  readonly numeroFacturaProveedor: string;
  readonly fechaEmision: string;
  readonly fechaVencimiento: string | null;
  readonly monedaCodigo: string;
  readonly estado: EstadoFacturaCompra;
  readonly observaciones: string | null;
  readonly subtotal: Money;
  readonly impuestoTotal: Money;
  readonly total: Money;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;
  readonly detalles: readonly CompraFacturaDetalleSnapshot[];

  private constructor(s: CompraFacturaSnapshot) {
    this.id = s.id; this.proveedorId = s.proveedorId; this.numeroFacturaProveedor = s.numeroFacturaProveedor;
    this.fechaEmision = s.fechaEmision; this.fechaVencimiento = s.fechaVencimiento; this.monedaCodigo = s.monedaCodigo;
    this.estado = s.estado; this.observaciones = s.observaciones;
    this.subtotal = dinero(s.subtotal); this.impuestoTotal = dinero(s.impuestoTotal); this.total = dinero(s.total);
    this.createdAt = s.createdAt; this.updatedAt = s.updatedAt; this.createdBy = s.createdBy; this.updatedBy = s.updatedBy;
    this.detalles = s.detalles;
    this.validar();
  }

  static crear(input: CrearCompraFacturaInput): CompraFactura {
    const ahora = new Date();
    const id = input.id ?? randomUUID();
    const proveedorId = input.proveedorId?.trim();
    if (!proveedorId) throw new Error('La factura requiere proveedor');
    const numero = input.numeroFacturaProveedor?.trim();
    if (!numero) throw new Error('La factura requiere número de factura del proveedor');
    const detalles = normalizarDetalles(input.detalles, id);
    const totales = calcularTotales(detalles);
    return new CompraFactura({
      id, proveedorId, numeroFacturaProveedor: numero,
      fechaEmision: normalizarFecha(input.fechaEmision),
      fechaVencimiento: input.fechaVencimiento ? normalizarFecha(input.fechaVencimiento, 'fecha de vencimiento') : null,
      monedaCodigo: (input.monedaCodigo ?? 'USD').trim().toUpperCase(),
      estado: 'borrador', observaciones: texto(input.observaciones),
      ...totales, createdAt: ahora, updatedAt: ahora,
      createdBy: input.createdBy ?? null, updatedBy: input.updatedBy ?? null,
      detalles,
    });
  }

  static rehidratar(s: CompraFacturaSnapshot): CompraFactura {
    return new CompraFactura({
      ...s,
      fechaEmision: normalizarFecha(s.fechaEmision),
      fechaVencimiento: s.fechaVencimiento ? normalizarFecha(s.fechaVencimiento, 'fecha de vencimiento') : null,
      observaciones: texto(s.observaciones),
      detalles: s.detalles.map((d) => ({ ...d, cantidad: normalizarCantidad(d.cantidad), precioUnitario: normalizarPrecio(d.precioUnitario), descuento: dinero(d.descuento).toDecimalString() })),
    });
  }

  conEstado(estado: EstadoFacturaCompra, fechaVencimiento?: string | null): CompraFactura {
    if (!ESTADOS_FACTURA_COMPRA.includes(estado)) throw new Error(`Estado de factura inválido: "${estado}"`);
    const s = this.toSnapshot();
    return new CompraFactura({
      ...s, estado,
      fechaVencimiento: fechaVencimiento !== undefined ? (fechaVencimiento ? normalizarFecha(fechaVencimiento, 'fecha de vencimiento') : null) : s.fechaVencimiento,
      updatedAt: new Date(),
    });
  }

  toSnapshot(): CompraFacturaSnapshot {
    return {
      id: this.id, proveedorId: this.proveedorId, numeroFacturaProveedor: this.numeroFacturaProveedor,
      fechaEmision: this.fechaEmision, fechaVencimiento: this.fechaVencimiento, monedaCodigo: this.monedaCodigo,
      estado: this.estado, observaciones: this.observaciones,
      subtotal: this.subtotal.toDecimalString(), impuestoTotal: this.impuestoTotal.toDecimalString(), total: this.total.toDecimalString(),
      createdAt: this.createdAt, updatedAt: this.updatedAt, createdBy: this.createdBy, updatedBy: this.updatedBy,
      detalles: this.detalles.map((d) => ({ ...d })),
    };
  }

  private validar(): void {
    if (!this.proveedorId) throw new Error('La factura requiere proveedor');
    if (!this.numeroFacturaProveedor) throw new Error('La factura requiere número de factura del proveedor');
    if (!ESTADOS_FACTURA_COMPRA.includes(this.estado)) throw new Error(`Estado de factura inválido: "${this.estado}"`);
    if (!/^[A-Z]{3}$/.test(this.monedaCodigo)) throw new Error('Moneda inválida');
    if (this.detalles.length === 0) throw new Error('La factura debe tener al menos una línea');
  }
}
