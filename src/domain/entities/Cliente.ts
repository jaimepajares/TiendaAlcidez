import { randomUUID } from 'node:crypto';
import { DiasPlazo } from '../value-objects/DiasPlazo';
import { Dui, Nit, Nrc, Pasaporte } from '../value-objects/IdentificacionFiscal';
import { Money } from '../value-objects/Money';
import {
  ESTADOS_CLIENTE,
  TIPOS_PERSONA,
  type EstadoCliente,
  type TipoPersona,
} from '../value-objects/cliente';

export interface CrearClienteInput {
  id?: string;
  tipoPersona: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nombreComercial?: string | null;
  nit?: string | null;
  nrc?: string | null;
  dui?: string | null;
  pasaporte?: string | null;
  esContribuyenteIva?: boolean;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaClienteId?: string | null;
  zonaId?: string | null;
  listaPrecioId?: string | null;
  limiteCredito?: Money;
  diasPlazo?: number;
  estado?: EstadoCliente;
  activo?: boolean;
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface ActualizarClienteInput {
  tipoPersona?: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nombreComercial?: string | null;
  nit?: string | null;
  nrc?: string | null;
  dui?: string | null;
  pasaporte?: string | null;
  esContribuyenteIva?: boolean;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaClienteId?: string | null;
  zonaId?: string | null;
  listaPrecioId?: string | null;
  limiteCredito?: Money;
  diasPlazo?: number;
  estado?: EstadoCliente;
  activo?: boolean;
  updatedBy?: string | null;
}

/** Representación primitiva usada por persistencia y tests. */
export interface ClienteSnapshot {
  id: string;
  tipoPersona: TipoPersona;
  razonSocial: string | null;
  nombres: string | null;
  apellidos: string | null;
  nombreComercial: string | null;
  nit: string | null;
  nrc: string | null;
  dui: string | null;
  pasaporte: string | null;
  esContribuyenteIva: boolean;
  esAgenteRetencion: boolean;
  esAgentePercepcion: boolean;
  categoriaClienteId: string | null;
  zonaId: string | null;
  listaPrecioId: string | null;
  limiteCredito: string;
  diasPlazo: number;
  estado: EstadoCliente;
  activo: boolean;
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}

function texto(valor: string | null | undefined): string | null {
  const normalizado = valor?.trim();
  return normalizado ? normalizado : null;
}

/**
 * Cliente de Fase 1 (T5 de `Docs/plan_implementacion.md`).
 *
 * Modela la tipificación natural/jurídica (D3), los identificadores fiscales
 * separados (D2) y las condiciones comerciales y crediticias. La entidad
 * normaliza y valida sus invariantes al construirse o actualizarse; la
 * persistencia no acepta valores inválidos.
 */
export class Cliente {
  readonly id: string;
  readonly tipoPersona: TipoPersona;
  readonly razonSocial: string | null;
  readonly nombres: string | null;
  readonly apellidos: string | null;
  readonly nombreComercial: string | null;
  readonly nit: Nit | null;
  readonly nrc: Nrc | null;
  readonly dui: Dui | null;
  readonly pasaporte: Pasaporte | null;
  readonly esContribuyenteIva: boolean;
  readonly esAgenteRetencion: boolean;
  readonly esAgentePercepcion: boolean;
  readonly categoriaClienteId: string | null;
  readonly zonaId: string | null;
  readonly listaPrecioId: string | null;
  readonly limiteCredito: Money;
  readonly diasPlazo: DiasPlazo;
  readonly estado: EstadoCliente;
  readonly activo: boolean;
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;

  private constructor(snapshot: ClienteSnapshot) {
    this.id = snapshot.id;
    this.tipoPersona = snapshot.tipoPersona;
    this.razonSocial = snapshot.razonSocial;
    this.nombres = snapshot.nombres;
    this.apellidos = snapshot.apellidos;
    this.nombreComercial = snapshot.nombreComercial;
    this.nit = snapshot.nit ? Nit.crear(snapshot.nit) : null;
    this.nrc = snapshot.nrc ? Nrc.crear(snapshot.nrc) : null;
    this.dui = snapshot.dui ? Dui.crear(snapshot.dui) : null;
    this.pasaporte = snapshot.pasaporte ? Pasaporte.crear(snapshot.pasaporte) : null;
    this.esContribuyenteIva = snapshot.esContribuyenteIva;
    this.esAgenteRetencion = snapshot.esAgenteRetencion;
    this.esAgentePercepcion = snapshot.esAgentePercepcion;
    this.categoriaClienteId = snapshot.categoriaClienteId;
    this.zonaId = snapshot.zonaId;
    this.listaPrecioId = snapshot.listaPrecioId;
    this.limiteCredito = Money.fromDecimalString(snapshot.limiteCredito);
    this.diasPlazo = DiasPlazo.crear(snapshot.diasPlazo);
    this.estado = snapshot.estado;
    this.activo = snapshot.activo;
    this.createdAt = snapshot.createdAt;
    this.updatedAt = snapshot.updatedAt;
    this.createdBy = snapshot.createdBy;
    this.updatedBy = snapshot.updatedBy;

    this.validar();
  }

  static crear(input: CrearClienteInput): Cliente {
    const ahora = new Date();

    return new Cliente({
      id: input.id ?? randomUUID(),
      tipoPersona: input.tipoPersona,
      razonSocial: texto(input.razonSocial),
      nombres: texto(input.nombres),
      apellidos: texto(input.apellidos),
      nombreComercial: texto(input.nombreComercial),
      nit: texto(input.nit),
      nrc: texto(input.nrc),
      dui: texto(input.dui),
      pasaporte: texto(input.pasaporte),
      esContribuyenteIva: input.esContribuyenteIva ?? false,
      esAgenteRetencion: input.esAgenteRetencion ?? false,
      esAgentePercepcion: input.esAgentePercepcion ?? false,
      categoriaClienteId: input.categoriaClienteId ?? null,
      zonaId: input.zonaId ?? null,
      listaPrecioId: input.listaPrecioId ?? null,
      limiteCredito: (input.limiteCredito ?? Money.zero()).toDecimalString(),
      diasPlazo: input.diasPlazo ?? 0,
      estado: input.estado ?? 'activo',
      activo: input.activo ?? true,
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: input.createdBy ?? null,
      updatedBy: input.updatedBy ?? null,
    });
  }

  /** Reconstruye la entidad desde persistencia sin regenerar identidad ni fechas. */
  static rehidratar(snapshot: ClienteSnapshot): Cliente {
    return new Cliente({
      ...snapshot,
      razonSocial: texto(snapshot.razonSocial),
      nombres: texto(snapshot.nombres),
      apellidos: texto(snapshot.apellidos),
      nombreComercial: texto(snapshot.nombreComercial),
      nit: texto(snapshot.nit),
      nrc: texto(snapshot.nrc),
      dui: texto(snapshot.dui),
      pasaporte: texto(snapshot.pasaporte),
    });
  }

  actualizar(input: ActualizarClienteInput): Cliente {
    const snapshot = this.toSnapshot();

    return new Cliente({
      ...snapshot,
      tipoPersona: input.tipoPersona ?? snapshot.tipoPersona,
      razonSocial: input.razonSocial !== undefined ? input.razonSocial : snapshot.razonSocial,
      nombres: input.nombres !== undefined ? input.nombres : snapshot.nombres,
      apellidos: input.apellidos !== undefined ? input.apellidos : snapshot.apellidos,
      nombreComercial:
        input.nombreComercial !== undefined ? input.nombreComercial : snapshot.nombreComercial,
      nit: input.nit !== undefined ? input.nit : snapshot.nit,
      nrc: input.nrc !== undefined ? input.nrc : snapshot.nrc,
      dui: input.dui !== undefined ? input.dui : snapshot.dui,
      pasaporte: input.pasaporte !== undefined ? input.pasaporte : snapshot.pasaporte,
      esContribuyenteIva: input.esContribuyenteIva ?? snapshot.esContribuyenteIva,
      esAgenteRetencion: input.esAgenteRetencion ?? snapshot.esAgenteRetencion,
      esAgentePercepcion: input.esAgentePercepcion ?? snapshot.esAgentePercepcion,
      categoriaClienteId:
        input.categoriaClienteId !== undefined
          ? input.categoriaClienteId
          : snapshot.categoriaClienteId,
      zonaId: input.zonaId !== undefined ? input.zonaId : snapshot.zonaId,
      listaPrecioId:
        input.listaPrecioId !== undefined ? input.listaPrecioId : snapshot.listaPrecioId,
      limiteCredito: (input.limiteCredito ?? this.limiteCredito).toDecimalString(),
      diasPlazo: input.diasPlazo ?? snapshot.diasPlazo,
      estado: input.estado ?? snapshot.estado,
      activo: input.activo ?? snapshot.activo,
      updatedAt: new Date(),
      updatedBy: input.updatedBy !== undefined ? input.updatedBy : snapshot.updatedBy,
    });
  }

  toSnapshot(): ClienteSnapshot {
    return {
      id: this.id,
      tipoPersona: this.tipoPersona,
      razonSocial: this.razonSocial,
      nombres: this.nombres,
      apellidos: this.apellidos,
      nombreComercial: this.nombreComercial,
      nit: this.nit?.valor ?? null,
      nrc: this.nrc?.valor ?? null,
      dui: this.dui?.valor ?? null,
      pasaporte: this.pasaporte?.valor ?? null,
      esContribuyenteIva: this.esContribuyenteIva,
      esAgenteRetencion: this.esAgenteRetencion,
      esAgentePercepcion: this.esAgentePercepcion,
      categoriaClienteId: this.categoriaClienteId,
      zonaId: this.zonaId,
      listaPrecioId: this.listaPrecioId,
      limiteCredito: this.limiteCredito.toDecimalString(),
      diasPlazo: this.diasPlazo.valor,
      estado: this.estado,
      activo: this.activo,
      createdAt: this.createdAt,
      updatedAt: this.updatedAt,
      createdBy: this.createdBy,
      updatedBy: this.updatedBy,
    };
  }

  private validar(): void {
    if (!TIPOS_PERSONA.includes(this.tipoPersona)) {
      throw new Error(`Tipo de persona inválido: "${this.tipoPersona}"`);
    }
    if (!ESTADOS_CLIENTE.includes(this.estado)) {
      throw new Error(`Estado de cliente inválido: "${this.estado}"`);
    }
    if (this.tipoPersona === 'juridica' && !this.razonSocial) {
      throw new Error('Persona jurídica requiere razón social');
    }
    if (this.tipoPersona === 'natural' && (!this.nombres || !this.apellidos)) {
      throw new Error('Persona natural requiere nombres y apellidos');
    }
    if (this.limiteCredito.isNegative()) {
      throw new Error('El límite de crédito no puede ser negativo');
    }
  }
}
