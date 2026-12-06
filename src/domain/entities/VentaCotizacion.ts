import { randomUUID } from 'node:crypto';
import { Money } from '../value-objects/Money';

export const ESTADOS_COTIZACION = ['borrador', 'aprobada', 'convertida', 'anulada'] as const;
export type EstadoCotizacion = (typeof ESTADOS_COTIZACION)[number];
const TRANSICIONES: Record<EstadoCotizacion, readonly EstadoCotizacion[]> = {
  borrador: ['aprobada', 'anulada'],
  aprobada: ['convertida', 'anulada'],
  convertida: [],
  anulada: [],
};

export interface VentaCotizacionDetalleInput {
  id?: string; itemId: string; cantidad: string; precioUnitario: string; descuento?: string; impuestoId?: string | null;
}
export interface CrearVentaCotizacionInput {
  id?: string; clienteId: string; fechaEmision: string; fechaVencimiento: string; monedaCodigo?: string; observaciones?: string | null;
  detalles: VentaCotizacionDetalleInput[]; createdBy?: string | null; updatedBy?: string | null;
}
export interface VentaCotizacionDetalleSnapshot {
  id: string; cotizacionId: string; itemId: string; cantidad: string; precioUnitario: string; descuento: string; impuestoId: string | null; subtotal: string;
}
export interface VentaCotizacionSnapshot {
  id: string; clienteId: string; fechaEmision: string; fechaVencimiento: string; monedaCodigo: string; estado: EstadoCotizacion;
  observaciones: string | null; subtotal: string; impuestoTotal: string; total: string;
  createdAt: Date; updatedAt: Date; createdBy: string | null; updatedBy: string | null; detalles: VentaCotizacionDetalleSnapshot[];
}
function texto(v: string | null | undefined): string | null { const t = v?.trim(); return t ? t : null; }
function fecha(v: string, campo: string): string { const n = v.trim(); if (!/^\d{4}-\d{2}-\d{2}$/.test(n)) throw new Error(`La ${campo} debe tener formato YYYY-MM-DD`); return n; }
function cantidad(v: string): string { const n = v.trim(); if (!/^\d+(\.\d{1,4})?$/.test(n) || Number(n) <= 0) throw new Error('La cantidad debe ser un decimal positivo con hasta 4 decimales'); return n; }
function precio(v: string): string { const n = v.trim(); if (!/^\d+(\.\d{1,4})?$/.test(n)) throw new Error('El precio unitario debe ser decimal no negativo'); return n; }
function dinero(v: string): Money { return Money.fromDecimalString(v); }
function subtotalLinea(c: string, p: string, d: string): Money { const bruto = Money.fromCents(Math.round(Number(c) * Number(p) * 100)); const desc = dinero(d); if (desc.cents > bruto.cents) throw new Error('El descuento no puede exceder el subtotal de la línea'); return bruto.subtract(desc); }
function normalizarDetalles(detalles: VentaCotizacionDetalleInput[], id: string): VentaCotizacionDetalleSnapshot[] {
  if (detalles.length === 0) throw new Error('La cotización debe tener al menos una línea');
  return detalles.map((d) => { const itemId = d.itemId?.trim(); if (!itemId) throw new Error('Cada línea debe indicar un ítem'); const cant = cantidad(d.cantidad); const pre = precio(d.precioUnitario); const desc = dinero(d.descuento ?? '0').toDecimalString(); return { id: d.id ?? randomUUID(), cotizacionId: id, itemId, cantidad: cant, precioUnitario: pre, descuento: desc, impuestoId: d.impuestoId ?? null, subtotal: subtotalLinea(cant, pre, desc).toDecimalString() }; });
}
function totales(detalles: VentaCotizacionDetalleSnapshot[]) { let sub = Money.zero(); for (const d of detalles) sub = sub.add(dinero(d.subtotal)); const imp = Money.zero(); return { subtotal: sub.toDecimalString(), impuestoTotal: imp.toDecimalString(), total: sub.add(imp).toDecimalString() }; }

export class VentaCotizacion {
  readonly id: string; readonly clienteId: string; readonly fechaEmision: string; readonly fechaVencimiento: string; readonly monedaCodigo: string; readonly estado: EstadoCotizacion;
  readonly observaciones: string | null; readonly subtotal: Money; readonly impuestoTotal: Money; readonly total: Money;
  readonly createdAt: Date; readonly updatedAt: Date; readonly createdBy: string | null; readonly updatedBy: string | null; readonly detalles: readonly VentaCotizacionDetalleSnapshot[];
  private constructor(s: VentaCotizacionSnapshot) { this.id=s.id; this.clienteId=s.clienteId; this.fechaEmision=s.fechaEmision; this.fechaVencimiento=s.fechaVencimiento; this.monedaCodigo=s.monedaCodigo; this.estado=s.estado; this.observaciones=s.observaciones; this.subtotal=dinero(s.subtotal); this.impuestoTotal=dinero(s.impuestoTotal); this.total=dinero(s.total); this.createdAt=s.createdAt; this.updatedAt=s.updatedAt; this.createdBy=s.createdBy; this.updatedBy=s.updatedBy; this.detalles=s.detalles; this.validar(); }
  static crear(input: CrearVentaCotizacionInput): VentaCotizacion { const ahora=new Date(); const id=input.id??randomUUID(); const clienteId=input.clienteId?.trim(); if(!clienteId) throw new Error('La cotización requiere cliente'); const emision=fecha(input.fechaEmision,'fecha de emisión'); const vigencia=fecha(input.fechaVencimiento,'fecha de vencimiento'); if(vigencia < emision) throw new Error('La vigencia no puede ser anterior a la emisión'); const detalles=normalizarDetalles(input.detalles,id); return new VentaCotizacion({ id, clienteId, fechaEmision: emision, fechaVencimiento: vigencia, monedaCodigo:(input.monedaCodigo??'USD').trim().toUpperCase(), estado:'borrador', observaciones:texto(input.observaciones), ...totales(detalles), createdAt:ahora, updatedAt:ahora, createdBy:input.createdBy??null, updatedBy:input.updatedBy??null, detalles }); }
  static rehidratar(s: VentaCotizacionSnapshot): VentaCotizacion { return new VentaCotizacion({ ...s, fechaEmision: fecha(s.fechaEmision,'fecha de emisión'), fechaVencimiento: fecha(s.fechaVencimiento,'fecha de vencimiento'), observaciones: texto(s.observaciones), detalles: s.detalles.map((d)=>({ ...d, cantidad:cantidad(d.cantidad), precioUnitario:precio(d.precioUnitario), descuento:dinero(d.descuento).toDecimalString() })) }); }
  transicionar(estado: EstadoCotizacion, updatedBy?: string | null): VentaCotizacion { if(!ESTADOS_COTIZACION.includes(estado)) throw new Error(`Estado de cotización inválido: "${estado}"`); const permitidos=TRANSICIONES[this.estado]; if(!permitidos.includes(estado)) throw new Error(`No se puede pasar de ${this.estado} a ${estado}`); const s=this.toSnapshot(); return new VentaCotizacion({ ...s, estado, updatedAt:new Date(), updatedBy: updatedBy !== undefined ? updatedBy : s.updatedBy }); }
  toSnapshot(): VentaCotizacionSnapshot { return { id:this.id, clienteId:this.clienteId, fechaEmision:this.fechaEmision, fechaVencimiento:this.fechaVencimiento, monedaCodigo:this.monedaCodigo, estado:this.estado, observaciones:this.observaciones, subtotal:this.subtotal.toDecimalString(), impuestoTotal:this.impuestoTotal.toDecimalString(), total:this.total.toDecimalString(), createdAt:this.createdAt, updatedAt:this.updatedAt, createdBy:this.createdBy, updatedBy:this.updatedBy, detalles:this.detalles.map((d)=>({...d})) }; }
  private validar(): void { if(!this.clienteId) throw new Error('La cotización requiere cliente'); if(!ESTADOS_COTIZACION.includes(this.estado)) throw new Error(`Estado de cotización inválido: "${this.estado}"`); if(this.fechaVencimiento < this.fechaEmision) throw new Error('La vigencia no puede ser anterior a la emisión'); if(!/^[A-Z]{3}$/.test(this.monedaCodigo)) throw new Error('Moneda inválida'); if(this.detalles.length===0) throw new Error('La cotización debe tener al menos una línea'); }
}
