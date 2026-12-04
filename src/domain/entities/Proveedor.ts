import { randomUUID } from 'node:crypto';
import { DiasPlazo } from '../value-objects/DiasPlazo';
import { Nit, Nrc } from '../value-objects/IdentificacionFiscal';
import {
  ESTADOS_PROVEEDOR,
  TIPOS_CONTACTO,
  TIPOS_CUENTA_BANCO,
  TIPOS_DIRECCION,
  TIPOS_PAGO,
  type EstadoProveedor,
  type TipoContacto,
  type TipoCuentaBanco,
  type TipoDireccion,
  type TipoPago,
} from '../value-objects/proveedor';
import { TIPOS_PERSONA, type TipoPersona } from '../value-objects/cliente';

function texto(valor: string | null | undefined): string | null {
  const normalizado = valor?.trim();
  return normalizado ? normalizado : null;
}

function textoRequerido(valor: string, etiqueta: string): string {
  const normalizado = valor.trim();
  if (!normalizado) {
    throw new Error(`${etiqueta} es obligatorio`);
  }
  return normalizado;
}

function monedaNormalizada(valor: string): string {
  const codigo = valor.trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(codigo)) {
    throw new Error(`Código de moneda inválido: "${valor}"`);
  }
  return codigo;
}

// ---------------------------------------------------------------------------
// Contactos
// ---------------------------------------------------------------------------

export interface ProveedorContactoInput {
  id?: string;
  tipoContacto: TipoContacto;
  nombre: string;
  cargo?: string | null;
  telefono?: string | null;
  email?: string | null;
  esPrincipal?: boolean;
}

export interface ProveedorContactoSnapshot {
  id: string;
  tipoContacto: TipoContacto;
  nombre: string;
  cargo: string | null;
  telefono: string | null;
  email: string | null;
  esPrincipal: boolean;
}

/** Contacto directo del proveedor (compras, pagos, facturación...). */
export class ProveedorContacto {
  readonly id: string;
  readonly tipoContacto: TipoContacto;
  readonly nombre: string;
  readonly cargo: string | null;
  readonly telefono: string | null;
  readonly email: string | null;
  readonly esPrincipal: boolean;

  private constructor(snapshot: ProveedorContactoSnapshot) {
    this.id = snapshot.id;
    this.tipoContacto = snapshot.tipoContacto;
    this.nombre = snapshot.nombre;
    this.cargo = snapshot.cargo;
    this.telefono = snapshot.telefono;
    this.email = snapshot.email;
    this.esPrincipal = snapshot.esPrincipal;
    this.validar();
  }

  static crear(input: ProveedorContactoInput): ProveedorContacto {
    return new ProveedorContacto({
      id: input.id ?? randomUUID(),
      tipoContacto: input.tipoContacto,
      nombre: textoRequerido(input.nombre, 'El nombre del contacto'),
      cargo: texto(input.cargo),
      telefono: texto(input.telefono),
      email: texto(input.email),
      esPrincipal: input.esPrincipal ?? false,
    });
  }

  static rehidratar(snapshot: ProveedorContactoSnapshot): ProveedorContacto {
    return new ProveedorContacto(snapshot);
  }

  toSnapshot(): ProveedorContactoSnapshot {
    return {
      id: this.id,
      tipoContacto: this.tipoContacto,
      nombre: this.nombre,
      cargo: this.cargo,
      telefono: this.telefono,
      email: this.email,
      esPrincipal: this.esPrincipal,
    };
  }

  private validar(): void {
    if (!TIPOS_CONTACTO.includes(this.tipoContacto)) {
      throw new Error(`Tipo de contacto inválido: "${this.tipoContacto}"`);
    }
  }
}

// ---------------------------------------------------------------------------
// Direcciones
// ---------------------------------------------------------------------------

export interface ProveedorDireccionInput {
  id?: string;
  tipoDireccion: TipoDireccion;
  linea1: string;
  linea2?: string | null;
  municipioId?: string | null;
  codigoPostal?: string | null;
  referencia?: string | null;
  esPrincipal?: boolean;
}

export interface ProveedorDireccionSnapshot {
  id: string;
  tipoDireccion: TipoDireccion;
  linea1: string;
  linea2: string | null;
  municipioId: string | null;
  codigoPostal: string | null;
  referencia: string | null;
  esPrincipal: boolean;
}

/** Dirección de fiscal, envío, sucursal o recolección del proveedor. */
export class ProveedorDireccion {
  readonly id: string;
  readonly tipoDireccion: TipoDireccion;
  readonly linea1: string;
  readonly linea2: string | null;
  readonly municipioId: string | null;
  readonly codigoPostal: string | null;
  readonly referencia: string | null;
  readonly esPrincipal: boolean;

  private constructor(snapshot: ProveedorDireccionSnapshot) {
    this.id = snapshot.id;
    this.tipoDireccion = snapshot.tipoDireccion;
    this.linea1 = snapshot.linea1;
    this.linea2 = snapshot.linea2;
    this.municipioId = snapshot.municipioId;
    this.codigoPostal = snapshot.codigoPostal;
    this.referencia = snapshot.referencia;
    this.esPrincipal = snapshot.esPrincipal;
    this.validar();
  }

  static crear(input: ProveedorDireccionInput): ProveedorDireccion {
    return new ProveedorDireccion({
      id: input.id ?? randomUUID(),
      tipoDireccion: input.tipoDireccion,
      linea1: textoRequerido(input.linea1, 'La línea 1 de la dirección'),
      linea2: texto(input.linea2),
      municipioId: input.municipioId ?? null,
      codigoPostal: texto(input.codigoPostal),
      referencia: texto(input.referencia),
      esPrincipal: input.esPrincipal ?? false,
    });
  }

  static rehidratar(snapshot: ProveedorDireccionSnapshot): ProveedorDireccion {
    return new ProveedorDireccion(snapshot);
  }

  toSnapshot(): ProveedorDireccionSnapshot {
    return {
      id: this.id,
      tipoDireccion: this.tipoDireccion,
      linea1: this.linea1,
      linea2: this.linea2,
      municipioId: this.municipioId,
      codigoPostal: this.codigoPostal,
      referencia: this.referencia,
      esPrincipal: this.esPrincipal,
    };
  }

  private validar(): void {
    if (!TIPOS_DIRECCION.includes(this.tipoDireccion)) {
      throw new Error(`Tipo de dirección inválido: "${this.tipoDireccion}"`);
    }
  }
}

// ---------------------------------------------------------------------------
// Cuentas bancarias
// ---------------------------------------------------------------------------

export interface ProveedorCuentaBancoInput {
  id?: string;
  bancoId: string;
  tipoCuenta: TipoCuentaBanco;
  numeroCuenta: string;
  titular: string;
  swiftIban?: string | null;
  monedaCodigo?: string;
  homologada?: boolean;
  esPrincipal?: boolean;
}

export interface ProveedorCuentaBancoSnapshot {
  id: string;
  bancoId: string;
  tipoCuenta: TipoCuentaBanco;
  numeroCuenta: string;
  titular: string;
  swiftIban: string | null;
  monedaCodigo: string;
  homologada: boolean;
  esPrincipal: boolean;
}

/**
 * Cuenta bancaria asociada al proveedor.
 *
 * `homologada` solo debe pasar a `true` mediante `proveedor.cuenta.aprobar`
 * (RN-PROV-02, T8). El dominio acepta el valor de persistencia para rehidratar;
 * los flujos de alta y edición lo dejan en `false`.
 */
export class ProveedorCuentaBanco {
  readonly id: string;
  readonly bancoId: string;
  readonly tipoCuenta: TipoCuentaBanco;
  readonly numeroCuenta: string;
  readonly titular: string;
  readonly swiftIban: string | null;
  readonly monedaCodigo: string;
  readonly homologada: boolean;
  readonly esPrincipal: boolean;

  private constructor(snapshot: ProveedorCuentaBancoSnapshot) {
    this.id = snapshot.id;
    this.bancoId = snapshot.bancoId;
    this.tipoCuenta = snapshot.tipoCuenta;
    this.numeroCuenta = snapshot.numeroCuenta;
    this.titular = snapshot.titular;
    this.swiftIban = snapshot.swiftIban;
    this.monedaCodigo = snapshot.monedaCodigo;
    this.homologada = snapshot.homologada;
    this.esPrincipal = snapshot.esPrincipal;
    this.validar();
  }

  static crear(input: ProveedorCuentaBancoInput): ProveedorCuentaBanco {
    return new ProveedorCuentaBanco({
      id: input.id ?? randomUUID(),
      bancoId: textoRequerido(input.bancoId, 'El banco'),
      tipoCuenta: input.tipoCuenta,
      numeroCuenta: textoRequerido(input.numeroCuenta, 'El número de cuenta'),
      titular: textoRequerido(input.titular, 'El titular de la cuenta'),
      swiftIban: texto(input.swiftIban),
      monedaCodigo: monedaNormalizada(input.monedaCodigo ?? 'USD'),
      homologada: input.homologada ?? false,
      esPrincipal: input.esPrincipal ?? false,
    });
  }

  static rehidratar(snapshot: ProveedorCuentaBancoSnapshot): ProveedorCuentaBanco {
    return new ProveedorCuentaBanco(snapshot);
  }

  toSnapshot(): ProveedorCuentaBancoSnapshot {
    return {
      id: this.id,
      bancoId: this.bancoId,
      tipoCuenta: this.tipoCuenta,
      numeroCuenta: this.numeroCuenta,
      titular: this.titular,
      swiftIban: this.swiftIban,
      monedaCodigo: this.monedaCodigo,
      homologada: this.homologada,
      esPrincipal: this.esPrincipal,
    };
  }

  private validar(): void {
    if (!TIPOS_CUENTA_BANCO.includes(this.tipoCuenta)) {
      throw new Error(`Tipo de cuenta bancaria inválido: "${this.tipoCuenta}"`);
    }
  }
}

// ---------------------------------------------------------------------------
// Proveedor
// ---------------------------------------------------------------------------

export interface CrearProveedorInput {
  id?: string;
  tipoPersona: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nit?: string | null;
  nrc?: string | null;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaProveedorId?: string | null;
  tipoPagoPreferido?: TipoPago;
  diasPlazo?: number;
  monedaCodigo?: string;
  estado?: EstadoProveedor;
  activo?: boolean;
  contactos?: readonly ProveedorContactoInput[];
  direcciones?: readonly ProveedorDireccionInput[];
  cuentasBancarias?: readonly ProveedorCuentaBancoInput[];
  createdBy?: string | null;
  updatedBy?: string | null;
}

export interface ActualizarProveedorInput {
  tipoPersona?: TipoPersona;
  razonSocial?: string | null;
  nombres?: string | null;
  apellidos?: string | null;
  nit?: string | null;
  nrc?: string | null;
  esAgenteRetencion?: boolean;
  esAgentePercepcion?: boolean;
  categoriaProveedorId?: string | null;
  tipoPagoPreferido?: TipoPago;
  diasPlazo?: number;
  monedaCodigo?: string;
  estado?: EstadoProveedor;
  activo?: boolean;
  contactos?: readonly ProveedorContactoInput[];
  direcciones?: readonly ProveedorDireccionInput[];
  cuentasBancarias?: readonly ProveedorCuentaBancoInput[];
  updatedBy?: string | null;
}

/** Representación primitiva usada por persistencia y tests. */
export interface ProveedorSnapshot {
  id: string;
  tipoPersona: TipoPersona;
  razonSocial: string | null;
  nombres: string | null;
  apellidos: string | null;
  nit: string | null;
  nrc: string | null;
  esAgenteRetencion: boolean;
  esAgentePercepcion: boolean;
  categoriaProveedorId: string | null;
  tipoPagoPreferido: TipoPago;
  diasPlazo: number;
  monedaCodigo: string;
  estado: EstadoProveedor;
  activo: boolean;
  contactos: ProveedorContactoSnapshot[];
  direcciones: ProveedorDireccionSnapshot[];
  cuentasBancarias: ProveedorCuentaBancoSnapshot[];
  createdAt: Date;
  updatedAt: Date;
  createdBy: string | null;
  updatedBy: string | null;
}

/**
 * Proveedor de Fase 1 (T7 de `Docs/plan_implementacion.md`).
 *
 * Agrega la tipificación natural/jurídica y los identificadores fiscales (D2,
 * D3) con las condiciones financieras del perfil de proveedor. Contactos,
 * direcciones y cuentas bancarias se modelan como partes del agregado: el
 * repositorio las persiste junto al proveedor. Solo una parte de cada
 * colección puede ser principal.
 */
export class Proveedor {
  readonly id: string;
  readonly tipoPersona: TipoPersona;
  readonly razonSocial: string | null;
  readonly nombres: string | null;
  readonly apellidos: string | null;
  readonly nit: Nit | null;
  readonly nrc: Nrc | null;
  readonly esAgenteRetencion: boolean;
  readonly esAgentePercepcion: boolean;
  readonly categoriaProveedorId: string | null;
  readonly tipoPagoPreferido: TipoPago;
  readonly diasPlazo: DiasPlazo;
  readonly monedaCodigo: string;
  readonly estado: EstadoProveedor;
  readonly activo: boolean;
  readonly contactos: readonly ProveedorContacto[];
  readonly direcciones: readonly ProveedorDireccion[];
  readonly cuentasBancarias: readonly ProveedorCuentaBanco[];
  readonly createdAt: Date;
  readonly updatedAt: Date;
  readonly createdBy: string | null;
  readonly updatedBy: string | null;

  private constructor(snapshot: ProveedorSnapshot) {
    this.id = snapshot.id;
    this.tipoPersona = snapshot.tipoPersona;
    this.razonSocial = snapshot.razonSocial;
    this.nombres = snapshot.nombres;
    this.apellidos = snapshot.apellidos;
    this.nit = snapshot.nit ? Nit.crear(snapshot.nit) : null;
    this.nrc = snapshot.nrc ? Nrc.crear(snapshot.nrc) : null;
    this.esAgenteRetencion = snapshot.esAgenteRetencion;
    this.esAgentePercepcion = snapshot.esAgentePercepcion;
    this.categoriaProveedorId = snapshot.categoriaProveedorId;
    this.tipoPagoPreferido = snapshot.tipoPagoPreferido;
    this.diasPlazo = DiasPlazo.crear(snapshot.diasPlazo);
    this.monedaCodigo = snapshot.monedaCodigo;
    this.estado = snapshot.estado;
    this.activo = snapshot.activo;
    this.contactos = snapshot.contactos.map(ProveedorContacto.rehidratar);
    this.direcciones = snapshot.direcciones.map(ProveedorDireccion.rehidratar);
    this.cuentasBancarias = snapshot.cuentasBancarias.map(ProveedorCuentaBanco.rehidratar);
    this.createdAt = snapshot.createdAt;
    this.updatedAt = snapshot.updatedAt;
    this.createdBy = snapshot.createdBy;
    this.updatedBy = snapshot.updatedBy;

    this.validar();
  }

  static crear(input: CrearProveedorInput): Proveedor {
    const ahora = new Date();

    return new Proveedor({
      id: input.id ?? randomUUID(),
      tipoPersona: input.tipoPersona,
      razonSocial: texto(input.razonSocial),
      nombres: texto(input.nombres),
      apellidos: texto(input.apellidos),
      nit: texto(input.nit),
      nrc: texto(input.nrc),
      esAgenteRetencion: input.esAgenteRetencion ?? false,
      esAgentePercepcion: input.esAgentePercepcion ?? false,
      categoriaProveedorId: input.categoriaProveedorId ?? null,
      tipoPagoPreferido: input.tipoPagoPreferido ?? 'contado',
      diasPlazo: input.diasPlazo ?? 0,
      monedaCodigo: monedaNormalizada(input.monedaCodigo ?? 'USD'),
      estado: input.estado ?? 'activo',
      activo: input.activo ?? true,
      contactos: (input.contactos ?? []).map((c) => ProveedorContacto.crear(c).toSnapshot()),
      direcciones: (input.direcciones ?? []).map((d) => ProveedorDireccion.crear(d).toSnapshot()),
      cuentasBancarias: (input.cuentasBancarias ?? []).map((c) =>
        ProveedorCuentaBanco.crear(c).toSnapshot(),
      ),
      createdAt: ahora,
      updatedAt: ahora,
      createdBy: input.createdBy ?? null,
      updatedBy: input.updatedBy ?? null,
    });
  }

  /** Reconstruye el agregado desde persistencia sin regenerar identidad ni fechas. */
  static rehidratar(snapshot: ProveedorSnapshot): Proveedor {
    return new Proveedor({
      ...snapshot,
      razonSocial: texto(snapshot.razonSocial),
      nombres: texto(snapshot.nombres),
      apellidos: texto(snapshot.apellidos),
      nit: texto(snapshot.nit),
      nrc: texto(snapshot.nrc),
    });
  }

  actualizar(input: ActualizarProveedorInput): Proveedor {
    const snapshot = this.toSnapshot();

    return new Proveedor({
      ...snapshot,
      tipoPersona: input.tipoPersona ?? snapshot.tipoPersona,
      razonSocial: input.razonSocial !== undefined ? texto(input.razonSocial) : snapshot.razonSocial,
      nombres: input.nombres !== undefined ? texto(input.nombres) : snapshot.nombres,
      apellidos: input.apellidos !== undefined ? texto(input.apellidos) : snapshot.apellidos,
      nit: input.nit !== undefined ? texto(input.nit) : snapshot.nit,
      nrc: input.nrc !== undefined ? texto(input.nrc) : snapshot.nrc,
      esAgenteRetencion: input.esAgenteRetencion ?? snapshot.esAgenteRetencion,
      esAgentePercepcion: input.esAgentePercepcion ?? snapshot.esAgentePercepcion,
      categoriaProveedorId:
        input.categoriaProveedorId !== undefined
          ? input.categoriaProveedorId
          : snapshot.categoriaProveedorId,
      tipoPagoPreferido: input.tipoPagoPreferido ?? snapshot.tipoPagoPreferido,
      diasPlazo: input.diasPlazo ?? snapshot.diasPlazo,
      monedaCodigo:
        input.monedaCodigo !== undefined
          ? monedaNormalizada(input.monedaCodigo)
          : snapshot.monedaCodigo,
      estado: input.estado ?? snapshot.estado,
      activo: input.activo ?? snapshot.activo,
      contactos:
        input.contactos !== undefined
          ? input.contactos.map((c) => ProveedorContacto.crear(c).toSnapshot())
          : snapshot.contactos,
      direcciones:
        input.direcciones !== undefined
          ? input.direcciones.map((d) => ProveedorDireccion.crear(d).toSnapshot())
          : snapshot.direcciones,
      cuentasBancarias:
        input.cuentasBancarias !== undefined
          ? input.cuentasBancarias.map((c) => ProveedorCuentaBanco.crear(c).toSnapshot())
          : snapshot.cuentasBancarias,
      updatedAt: new Date(),
      updatedBy: input.updatedBy !== undefined ? input.updatedBy : snapshot.updatedBy,
    });
  }

  /**
   * Marca una cuenta bancaria como homologada (RN-PROV-02, T8).
   *
   * La homologación solo debe invocarse desde el caso de uso protegido por
   * `proveedor.cuenta.aprobar`; el resto de la cuenta se conserva intacto.
   */
  homologarCuenta(cuentaId: string, updatedBy?: string | null): Proveedor {
    const existe = this.cuentasBancarias.some((cuenta) => cuenta.id === cuentaId);
    if (!existe) {
      throw new Error(`Cuenta bancaria no encontrada: ${cuentaId}`);
    }

    const snapshot = this.toSnapshot();
    return new Proveedor({
      ...snapshot,
      cuentasBancarias: this.cuentasBancarias.map((cuenta) =>
        cuenta.id === cuentaId
          ? { ...cuenta.toSnapshot(), homologada: true }
          : cuenta.toSnapshot(),
      ),
      updatedAt: new Date(),
      updatedBy: updatedBy !== undefined ? updatedBy : snapshot.updatedBy,
    });
  }

  toSnapshot(): ProveedorSnapshot {
    return {
      id: this.id,
      tipoPersona: this.tipoPersona,
      razonSocial: this.razonSocial,
      nombres: this.nombres,
      apellidos: this.apellidos,
      nit: this.nit?.valor ?? null,
      nrc: this.nrc?.valor ?? null,
      esAgenteRetencion: this.esAgenteRetencion,
      esAgentePercepcion: this.esAgentePercepcion,
      categoriaProveedorId: this.categoriaProveedorId,
      tipoPagoPreferido: this.tipoPagoPreferido,
      diasPlazo: this.diasPlazo.valor,
      monedaCodigo: this.monedaCodigo,
      estado: this.estado,
      activo: this.activo,
      contactos: this.contactos.map((c) => c.toSnapshot()),
      direcciones: this.direcciones.map((d) => d.toSnapshot()),
      cuentasBancarias: this.cuentasBancarias.map((c) => c.toSnapshot()),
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
    if (!ESTADOS_PROVEEDOR.includes(this.estado)) {
      throw new Error(`Estado de proveedor inválido: "${this.estado}"`);
    }
    if (!TIPOS_PAGO.includes(this.tipoPagoPreferido)) {
      throw new Error(`Tipo de pago inválido: "${this.tipoPagoPreferido}"`);
    }
    if (this.tipoPersona === 'juridica' && !this.razonSocial) {
      throw new Error('Persona jurídica requiere razón social');
    }
    if (this.tipoPersona === 'natural' && (!this.nombres || !this.apellidos)) {
      throw new Error('Persona natural requiere nombres y apellidos');
    }

    this.validarPrincipalUnico(this.contactos, 'contactos');
    this.validarPrincipalUnico(this.direcciones, 'direcciones');
    this.validarPrincipalUnico(this.cuentasBancarias, 'cuentas bancarias');
  }

  private validarPrincipalUnico(
    partes: readonly { esPrincipal: boolean }[],
    etiqueta: string,
  ): void {
    const principales = partes.filter((parte) => parte.esPrincipal).length;
    if (principales > 1) {
      throw new Error(`Solo puede haber un registro principal en ${etiqueta}`);
    }
  }
}
