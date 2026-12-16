import { randomUUID } from 'node:crypto';
import { Money } from '../value-objects/Money';

export const TIPOS_DTE_VENTA = ['consumidor_final', 'ccf', 'nota_credito', 'nota_debito'] as const;
export type TipoDteVenta = (typeof TIPOS_DTE_VENTA)[number];
export const TIPOS_FACTURA_VENTA = ['consumidor_final', 'ccf'] as const;
export type TipoFacturaVenta = (typeof TIPOS_FACTURA_VENTA)[number];
export const ESTADOS_FACTURA_VENTA = ['emitida', 'anulada'] as const;
export type EstadoFacturaVenta = (typeof ESTADOS_FACTURA_VENTA)[number];

export interface VentaFacturaDetalleInput {
  id?: string; itemId: string; cantidad: string; precioUnitario: string; descuento?: string; impuestoId?: string | null;
}
export interface CrearVentaFacturaInput {
  id?: string; clienteId: string; ordenId?: string | null; serieId: string; tipoDte: TipoFacturaVenta;
  numeroCorrelativo: number; numeroControl: string; fechaEmision: string; monedaCodigo?: string;
  tipoPago?: 'contado' | 'credito'; observaciones?: string | null; detalles: VentaFacturaDetalleInput[];
  createdBy?: string | null; updatedBy?: string | null;
}
export interface VentaFacturaDetalleSnapshot {
  id: string; facturaId: string; itemId: string; cantidad: string; precioUnitario: string; descuento: string; impuestoId: string | null; subtotal: string;
}
export interface VentaFacturaSnapshot {
  id: string; clienteId: string; ordenId: string | null; serieId: string; tipoDte: TipoFacturaVenta; numeroCorrelativo: number; numeroControl: string;
  fechaEmision: string; monedaCodigo: string; tipoPago: 'contado' | 'credito'; estado: EstadoFacturaVenta; observaciones: string | null;
  subtotal: string; impuestoTotal: string; total: string; createdAt: Date; updatedAt: Date; createdBy: string | null; updatedBy: string | null;
  detalles: VentaFacturaDetalleSnapshot[];
}
function texto(v: string | null | undefined): string | null { const t = v?.trim(); return t ? t : null; }
function fecha(v: string): string { const n = v.trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error('La fecha de emisión debe tener formato YYYY-MM-DD'); return n; }
function cant(v: string): string { const n = v.trim(); if (!/^\d+(\.\d{1,4})?$/.test(n) || Number(n) <= 0) throw new Error('La cantidad debe ser un decimal positivo con hasta 4 decimales'); return n; }
function precio(v: string): string { const n = v.trim(); if (!/^\d+(\.\d{1,4})?$/.test(n)) throw new Error('El precio unitario debe ser decimal no negativo'); return n; }
function dinero(v: string): Money { return Money.fromDecimalString(v); }
function subLinea(c: string, p: string, d: string): Money { const bruto = Money.fromCents(Math.round(Number(c) * Number(p) * 100)); const desc = dinero(d); if (desc.cents > bruto.cents) throw new Error('El descuento no puede exceder el subtotal de la línea'); return bruto.subtract(desc); }
function normDets(detalles: VentaFacturaDetalleInput[], facturaId: string): VentaFacturaDetalleSnapshot[] {
  if (detalles.length === 0) throw new Error('La factura debe tener al menos una línea');
  return detalles.map((d) => { const itemId = d.itemId?.trim(); if (!itemId) throw new Error('Cada línea debe indicar un ítem'); const c = cant(d.cantidad); const p = precio(d.precioUnitario); const de = dinero(d.descuento ?? '0').toDecimalString(); return { id: d.id ?? randomUUID(), facturaId, itemId, cantidad: c, precioUnitario: p, descuento: de, impuestoId: d.impuestoId ?? null, subtotal: subLinea(c, p, de).toDecimalString() }; });
}
function totales(detalles: VentaFacturaDetalleSnapshot[]) { let s = Money.zero(); for (const d of detalles) s = s.add(dinero(d.subtotal)); const i = Money.zero(); return { subtotal: s.toDecimalString(), impuestoTotal: i.toDecimalString(), total: s.add(i).toDecimalString() }; }

export class VentaFactura {
  readonly id: string; readonly clienteId: string; readonly ordenId: string | null; readonly serieId: string; readonly tipoDte: TipoFacturaVenta;
  readonly numeroCorrelativo: number; readonly numeroControl: string; readonly fechaEmision: string; readonly monedaCodigo: string; readonly tipoPago: 'contado' | 'credito';
  readonly estado: EstadoFacturaVenta; readonly observaciones: string | null; readonly subtotal: Money; readonly impuestoTotal: Money; readonly total: Money;
  readonly createdAt: Date; readonly updatedAt: Date; readonly createdBy: string | null; readonly updatedBy: string | null; readonly detalles: readonly VentaFacturaDetalleSnapshot[];
  private constructor(s: VentaFacturaSnapshot) { this.id=s.id; this.clienteId=s.clienteId; this.ordenId=s.ordenId; this.serieId=s.serieId; this.tipoDte=s.tipoDte; this.numeroCorrelativo=s.numeroCorrelativo; this.numeroControl=s.numeroControl; this.fechaEmision=s.fechaEmision; this.monedaCodigo=s.monedaCodigo; this.tipoPago=s.tipoPago; this.estado=s.estado; this.observaciones=s.observaciones; this.subtotal=dinero(s.subtotal); this.impuestoTotal=dinero(s.impuestoTotal); this.total=dinero(s.total); this.createdAt=s.createdAt; this.updatedAt=s.updatedAt; this.createdBy=s.createdBy; this.updatedBy=s.updatedBy; this.detalles=s.detalles; this.validar(); }
  static emitir(input: CrearVentaFacturaInput): VentaFactura {
    const ahora = new Date(); const id = input.id ?? randomUUID(); const clienteId = input.clienteId?.trim(); if (!clienteId) throw new Error('La factura requiere cliente');
    if (!input.serieId?.trim()) throw new Error('La factura requiere serie fiscal');
    if (!TIPOS_FACTURA_VENTA.includes(input.tipoDte)) throw new Error('Tipo de DTE inválido');
    if (!Number.isInteger(input.numeroCorrelativo) || input.numeroCorrelativo <= 0) throw new Error('El correlativo fiscal debe ser un entero positivo');
    const numeroControl = input.numeroControl?.trim(); if (!numeroControl) throw new Error('El número de control es requerido');
    const detalles = normDets(input.detalles, id);
    return new VentaFactura({ id, clienteId, ordenId: input.ordenId?.trim() || null, serieId: input.serieId.trim(), tipoDte: input.tipoDte, numeroCorrelativo: input.numeroCorrelativo, numeroControl, fechaEmision: fecha(input.fechaEmision), monedaCodigo: (input.monedaCodigo ?? 'USD').trim().toUpperCase(), tipoPago: input.tipoPago ?? 'contado', estado: 'emitida', observaciones: texto(input.observaciones), ...totales(detalles), createdAt: ahora, updatedAt: ahora, createdBy: input.createdBy ?? null, updatedBy: input.updatedBy ?? null, detalles });
  }
  static rehidratar(s: VentaFacturaSnapshot): VentaFactura { return new VentaFactura({ ...s, observaciones: texto(s.observaciones), detalles: s.detalles.map((d) => ({ ...d, cantidad: cant(d.cantidad), precioUnitario: precio(d.precioUnitario), descuento: dinero(d.descuento).toDecimalString() })) }); }
  anular(updatedBy?: string | null): VentaFactura { if (this.estado === 'anulada') throw new Error('La factura ya está anulada'); const s = this.toSnapshot(); return new VentaFactura({ ...s, estado: 'anulada', updatedAt: new Date(), updatedBy: updatedBy !== undefined ? updatedBy : s.updatedBy }); }
  toSnapshot(): VentaFacturaSnapshot { return { id: this.id, clienteId: this.clienteId, ordenId: this.ordenId, serieId: this.serieId, tipoDte: this.tipoDte, numeroCorrelativo: this.numeroCorrelativo, numeroControl: this.numeroControl, fechaEmision: this.fechaEmision, monedaCodigo: this.monedaCodigo, tipoPago: this.tipoPago, estado: this.estado, observaciones: this.observaciones, subtotal: this.subtotal.toDecimalString(), impuestoTotal: this.impuestoTotal.toDecimalString(), total: this.total.toDecimalString(), createdAt: this.createdAt, updatedAt: this.updatedAt, createdBy: this.createdBy, updatedBy: this.updatedBy, detalles: this.detalles.map((d) => ({ ...d })) }; }
  private validar(): void { if (!this.clienteId) throw new Error('La factura requiere cliente'); if (!this.serieId) throw new Error('La factura requiere serie fiscal'); if (!TIPOS_FACTURA_VENTA.includes(this.tipoDte)) throw new Error('Tipo de DTE inválido'); if (!Number.isInteger(this.numeroCorrelativo) || this.numeroCorrelativo <= 0) throw new Error('El correlativo fiscal debe ser un entero positivo'); if (!this.numeroControl) throw new Error('El número de control es requerido'); if (!ESTADOS_FACTURA_VENTA.includes(this.estado)) throw new Error('Estado de factura inválido'); if (!/^[A-Z]{3}$/.test(this.monedaCodigo)) throw new Error('Moneda inválida'); if (this.detalles.length === 0) throw new Error('La factura debe tener al menos una línea'); }
}
