import { asc, eq, inArray } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { CryptoPort } from '../../../application/ports/CryptoPort';
import type { ProveedorRepositoryPort } from '../../../application/ports/ProveedorRepositoryPort';
import {
  Proveedor,
  type ProveedorContactoSnapshot,
  type ProveedorCuentaBancoSnapshot,
  type ProveedorDireccionSnapshot,
} from '../../../domain/entities/Proveedor';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type Transaction = Parameters<Parameters<Database['transaction']>[0]>[0];

type ProveedorRow = typeof schema.proveedor.$inferSelect;
type ContactoRow = typeof schema.proveedorContacto.$inferSelect;
type DireccionRow = typeof schema.proveedorDireccion.$inferSelect;
type CuentaRow = typeof schema.proveedorCuentaBanco.$inferSelect;

function contactoDesdeFila(row: ContactoRow): ProveedorContactoSnapshot {
  return {
    id: row.id,
    tipoContacto: row.tipoContacto,
    nombre: row.nombre,
    cargo: row.cargo,
    telefono: row.telefono,
    email: row.email,
    esPrincipal: row.esPrincipal,
  };
}

function direccionDesdeFila(row: DireccionRow): ProveedorDireccionSnapshot {
  return {
    id: row.id,
    tipoDireccion: row.tipoDireccion,
    linea1: row.linea1,
    linea2: row.linea2,
    municipioId: row.municipioId,
    codigoPostal: row.codigoPostal,
    referencia: row.referencia,
    esPrincipal: row.esPrincipal,
  };
}

function cuentaDesdeFila(row: CuentaRow, crypto: CryptoPort): ProveedorCuentaBancoSnapshot {
  return {
    id: row.id,
    bancoId: row.bancoId,
    tipoCuenta: row.tipoCuenta,
    numeroCuenta: crypto.descifrar(row.numeroCuenta),
    titular: row.titular,
    swiftIban: row.swiftIban,
    monedaCodigo: row.monedaCodigo,
    homologada: row.homologada,
    esPrincipal: row.esPrincipal,
  };
}

function agruparPorProveedor<T extends { proveedorId: string }>(rows: T[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>();
  for (const row of rows) {
    const lista = mapa.get(row.proveedorId);
    if (lista) {
      lista.push(row);
    } else {
      mapa.set(row.proveedorId, [row]);
    }
  }
  return mapa;
}

function toDomain(
  row: ProveedorRow,
  contactos: ContactoRow[],
  direcciones: DireccionRow[],
  cuentas: CuentaRow[],
  crypto: CryptoPort,
): Proveedor {
  return Proveedor.rehidratar({
    id: row.id,
    tipoPersona: row.tipoPersona,
    razonSocial: row.razonSocial,
    nombres: row.nombres,
    apellidos: row.apellidos,
    nit: row.nit,
    nrc: row.nrc,
    esAgenteRetencion: row.esAgenteRetencion,
    esAgentePercepcion: row.esAgentePercepcion,
    categoriaProveedorId: row.categoriaProveedorId,
    tipoPagoPreferido: row.tipoPagoPreferido,
    diasPlazo: row.diasPlazo,
    monedaCodigo: row.monedaCodigo,
    estado: row.estado,
    activo: row.activo,
    contactos: contactos.map(contactoDesdeFila),
    direcciones: direcciones.map(direccionDesdeFila),
    cuentasBancarias: cuentas.map((cuenta) => cuentaDesdeFila(cuenta, crypto)),
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  });
}

/**
 * Implementación Drizzle de `ProveedorRepositoryPort`.
 *
 * El agregado se escribe en una transacción. Las partes (contactos,
 * direcciones y cuentas) se reemplazan por completo: la entidad es la dueña de
 * la colección y conserva los `id` de las partes que siguen vigentes. Esto
 * evita conflictos con el índice único parcial de `es_principal` al
 * intercambiar cuál parte lo es.
 */
export class DrizzleProveedorRepository implements ProveedorRepositoryPort {
  constructor(
    private readonly db: Database,
    private readonly crypto: CryptoPort,
  ) {}

  async crear(proveedor: Proveedor): Promise<Proveedor> {
    await this.db.transaction(async (tx) => {
      await tx.insert(schema.proveedor).values({
        id: proveedor.id,
        tipoPersona: proveedor.tipoPersona,
        razonSocial: proveedor.razonSocial,
        nombres: proveedor.nombres,
        apellidos: proveedor.apellidos,
        nit: proveedor.nit?.valor ?? null,
        nrc: proveedor.nrc?.valor ?? null,
        esAgenteRetencion: proveedor.esAgenteRetencion,
        esAgentePercepcion: proveedor.esAgentePercepcion,
        categoriaProveedorId: proveedor.categoriaProveedorId,
        tipoPagoPreferido: proveedor.tipoPagoPreferido,
        diasPlazo: proveedor.diasPlazo.valor,
        monedaCodigo: proveedor.monedaCodigo,
        estado: proveedor.estado,
        activo: proveedor.activo,
        createdAt: proveedor.createdAt,
        updatedAt: proveedor.updatedAt,
        createdBy: proveedor.createdBy,
        updatedBy: proveedor.updatedBy,
      });

      await this.escribirPartes(tx, proveedor);
    });

    return this.obtener(proveedor.id);
  }

  async actualizar(proveedor: Proveedor): Promise<Proveedor> {
    await this.db.transaction(async (tx) => {
      const [row] = await tx
        .update(schema.proveedor)
        .set({
          tipoPersona: proveedor.tipoPersona,
          razonSocial: proveedor.razonSocial,
          nombres: proveedor.nombres,
          apellidos: proveedor.apellidos,
          nit: proveedor.nit?.valor ?? null,
          nrc: proveedor.nrc?.valor ?? null,
          esAgenteRetencion: proveedor.esAgenteRetencion,
          esAgentePercepcion: proveedor.esAgentePercepcion,
          categoriaProveedorId: proveedor.categoriaProveedorId,
          tipoPagoPreferido: proveedor.tipoPagoPreferido,
          diasPlazo: proveedor.diasPlazo.valor,
          monedaCodigo: proveedor.monedaCodigo,
          estado: proveedor.estado,
          activo: proveedor.activo,
          updatedAt: proveedor.updatedAt,
          updatedBy: proveedor.updatedBy,
        })
        .where(eq(schema.proveedor.id, proveedor.id))
        .returning({ id: schema.proveedor.id });

      if (!row) {
        throw new Error(`Proveedor no encontrado: ${proveedor.id}`);
      }

      await this.escribirPartes(tx, proveedor);
    });

    return this.obtener(proveedor.id);
  }

  async buscarPorId(id: string): Promise<Proveedor | null> {
    const [row] = await this.db
      .select()
      .from(schema.proveedor)
      .where(eq(schema.proveedor.id, id))
      .limit(1);

    if (!row) {
      return null;
    }

    const [contactos, direcciones, cuentas] = await Promise.all([
      this.db
        .select()
        .from(schema.proveedorContacto)
        .where(eq(schema.proveedorContacto.proveedorId, id))
        .orderBy(asc(schema.proveedorContacto.id)),
      this.db
        .select()
        .from(schema.proveedorDireccion)
        .where(eq(schema.proveedorDireccion.proveedorId, id))
        .orderBy(asc(schema.proveedorDireccion.id)),
      this.db
        .select()
        .from(schema.proveedorCuentaBanco)
        .where(eq(schema.proveedorCuentaBanco.proveedorId, id))
        .orderBy(asc(schema.proveedorCuentaBanco.id)),
    ]);

    return toDomain(row, contactos, direcciones, cuentas, this.crypto);
  }

  async listar(): Promise<Proveedor[]> {
    const rows = await this.db
      .select()
      .from(schema.proveedor)
      .orderBy(asc(schema.proveedor.createdAt));

    if (rows.length === 0) {
      return [];
    }

    const ids = rows.map((row) => row.id);
    const [contactos, direcciones, cuentas] = await Promise.all([
      this.db
        .select()
        .from(schema.proveedorContacto)
        .where(inArray(schema.proveedorContacto.proveedorId, ids))
        .orderBy(asc(schema.proveedorContacto.id)),
      this.db
        .select()
        .from(schema.proveedorDireccion)
        .where(inArray(schema.proveedorDireccion.proveedorId, ids))
        .orderBy(asc(schema.proveedorDireccion.id)),
      this.db
        .select()
        .from(schema.proveedorCuentaBanco)
        .where(inArray(schema.proveedorCuentaBanco.proveedorId, ids))
        .orderBy(asc(schema.proveedorCuentaBanco.id)),
    ]);

    const contactosPorProveedor = agruparPorProveedor(contactos);
    const direccionesPorProveedor = agruparPorProveedor(direcciones);
    const cuentasPorProveedor = agruparPorProveedor(cuentas);

    return rows.map((row) =>
      toDomain(
        row,
        contactosPorProveedor.get(row.id) ?? [],
        direccionesPorProveedor.get(row.id) ?? [],
        cuentasPorProveedor.get(row.id) ?? [],
        this.crypto,
      ),
    );
  }

  private async obtener(id: string): Promise<Proveedor> {
    const proveedor = await this.buscarPorId(id);
    if (!proveedor) {
      throw new Error(`Proveedor no encontrado: ${id}`);
    }
    return proveedor;
  }

  private async escribirPartes(tx: Transaction, proveedor: Proveedor): Promise<void> {
    const ahora = proveedor.updatedAt;

    await tx
      .delete(schema.proveedorContacto)
      .where(eq(schema.proveedorContacto.proveedorId, proveedor.id));
    await tx
      .delete(schema.proveedorDireccion)
      .where(eq(schema.proveedorDireccion.proveedorId, proveedor.id));
    await tx
      .delete(schema.proveedorCuentaBanco)
      .where(eq(schema.proveedorCuentaBanco.proveedorId, proveedor.id));

    if (proveedor.contactos.length > 0) {
      await tx.insert(schema.proveedorContacto).values(
        proveedor.contactos.map((contacto) => ({
          id: contacto.id,
          proveedorId: proveedor.id,
          tipoContacto: contacto.tipoContacto,
          nombre: contacto.nombre,
          cargo: contacto.cargo,
          telefono: contacto.telefono,
          email: contacto.email,
          esPrincipal: contacto.esPrincipal,
          createdAt: ahora,
          updatedAt: ahora,
          createdBy: proveedor.createdBy,
          updatedBy: proveedor.updatedBy,
        })),
      );
    }

    if (proveedor.direcciones.length > 0) {
      await tx.insert(schema.proveedorDireccion).values(
        proveedor.direcciones.map((direccion) => ({
          id: direccion.id,
          proveedorId: proveedor.id,
          tipoDireccion: direccion.tipoDireccion,
          linea1: direccion.linea1,
          linea2: direccion.linea2,
          municipioId: direccion.municipioId,
          codigoPostal: direccion.codigoPostal,
          referencia: direccion.referencia,
          esPrincipal: direccion.esPrincipal,
          createdAt: ahora,
          updatedAt: ahora,
          createdBy: proveedor.createdBy,
          updatedBy: proveedor.updatedBy,
        })),
      );
    }

    if (proveedor.cuentasBancarias.length > 0) {
      await tx.insert(schema.proveedorCuentaBanco).values(
        proveedor.cuentasBancarias.map((cuenta) => ({
          id: cuenta.id,
          proveedorId: proveedor.id,
          bancoId: cuenta.bancoId,
          tipoCuenta: cuenta.tipoCuenta,
          numeroCuenta: this.crypto.cifrar(cuenta.numeroCuenta),
          titular: cuenta.titular,
          swiftIban: cuenta.swiftIban,
          monedaCodigo: cuenta.monedaCodigo,
          homologada: cuenta.homologada,
          esPrincipal: cuenta.esPrincipal,
          createdAt: ahora,
          updatedAt: ahora,
          createdBy: proveedor.createdBy,
          updatedBy: proveedor.updatedBy,
        })),
      );
    }
  }
}
