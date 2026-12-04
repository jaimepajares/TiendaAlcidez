import { asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type { ClienteRepositoryPort } from '../../../application/ports/ClienteRepositoryPort';
import { Cliente } from '../../../domain/entities/Cliente';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;
type ClienteRow = typeof schema.cliente.$inferSelect;

function toDomain(row: ClienteRow): Cliente {
  return Cliente.rehidratar({
    id: row.id,
    tipoPersona: row.tipoPersona,
    razonSocial: row.razonSocial,
    nombres: row.nombres,
    apellidos: row.apellidos,
    nombreComercial: row.nombreComercial,
    nit: row.nit,
    nrc: row.nrc,
    dui: row.dui,
    pasaporte: row.pasaporte,
    esContribuyenteIva: row.esContribuyenteIva,
    esAgenteRetencion: row.esAgenteRetencion,
    esAgentePercepcion: row.esAgentePercepcion,
    categoriaClienteId: row.categoriaClienteId,
    zonaId: row.zonaId,
    listaPrecioId: row.listaPrecioId,
    limiteCredito: row.limiteCredito,
    diasPlazo: row.diasPlazo,
    estado: row.estado,
    activo: row.activo,
    createdAt: row.createdAt,
    updatedAt: row.updatedAt,
    createdBy: row.createdBy,
    updatedBy: row.updatedBy,
  });
}

/**
 * Implementación Drizzle de `ClienteRepositoryPort`.
 *
 * Las columnas `numeric` viajan como `string` hasta el borde de persistencia,
 * donde la entidad las convierte a `Money` (D1). Las fechas de auditoría se
 * mantienen como `Date` dentro del dominio.
 */
export class DrizzleClienteRepository implements ClienteRepositoryPort {
  constructor(private readonly db: Database) {}

  async crear(cliente: Cliente): Promise<Cliente> {
    const [row] = await this.db
      .insert(schema.cliente)
      .values({
        id: cliente.id,
        tipoPersona: cliente.tipoPersona,
        razonSocial: cliente.razonSocial,
        nombres: cliente.nombres,
        apellidos: cliente.apellidos,
        nombreComercial: cliente.nombreComercial,
        nit: cliente.nit?.valor ?? null,
        nrc: cliente.nrc?.valor ?? null,
        dui: cliente.dui?.valor ?? null,
        pasaporte: cliente.pasaporte?.valor ?? null,
        esContribuyenteIva: cliente.esContribuyenteIva,
        esAgenteRetencion: cliente.esAgenteRetencion,
        esAgentePercepcion: cliente.esAgentePercepcion,
        categoriaClienteId: cliente.categoriaClienteId,
        zonaId: cliente.zonaId,
        listaPrecioId: cliente.listaPrecioId,
        limiteCredito: cliente.limiteCredito.toDecimalString(),
        diasPlazo: cliente.diasPlazo.valor,
        estado: cliente.estado,
        activo: cliente.activo,
        createdAt: cliente.createdAt,
        updatedAt: cliente.updatedAt,
        createdBy: cliente.createdBy,
        updatedBy: cliente.updatedBy,
      })
      .returning();

    if (!row) {
      throw new Error('No se pudo crear el cliente');
    }

    return toDomain(row);
  }

  async actualizar(cliente: Cliente): Promise<Cliente> {
    const [row] = await this.db
      .update(schema.cliente)
      .set({
        tipoPersona: cliente.tipoPersona,
        razonSocial: cliente.razonSocial,
        nombres: cliente.nombres,
        apellidos: cliente.apellidos,
        nombreComercial: cliente.nombreComercial,
        nit: cliente.nit?.valor ?? null,
        nrc: cliente.nrc?.valor ?? null,
        dui: cliente.dui?.valor ?? null,
        pasaporte: cliente.pasaporte?.valor ?? null,
        esContribuyenteIva: cliente.esContribuyenteIva,
        esAgenteRetencion: cliente.esAgenteRetencion,
        esAgentePercepcion: cliente.esAgentePercepcion,
        categoriaClienteId: cliente.categoriaClienteId,
        zonaId: cliente.zonaId,
        listaPrecioId: cliente.listaPrecioId,
        limiteCredito: cliente.limiteCredito.toDecimalString(),
        diasPlazo: cliente.diasPlazo.valor,
        estado: cliente.estado,
        activo: cliente.activo,
        updatedAt: cliente.updatedAt,
        updatedBy: cliente.updatedBy,
      })
      .where(eq(schema.cliente.id, cliente.id))
      .returning();

    if (!row) {
      throw new Error(`Cliente no encontrado: ${cliente.id}`);
    }

    return toDomain(row);
  }

  async buscarPorId(id: string): Promise<Cliente | null> {
    const [row] = await this.db
      .select()
      .from(schema.cliente)
      .where(eq(schema.cliente.id, id))
      .limit(1);

    return row ? toDomain(row) : null;
  }

  async listar(): Promise<Cliente[]> {
    const rows = await this.db
      .select()
      .from(schema.cliente)
      .orderBy(asc(schema.cliente.createdAt));

    return rows.map(toDomain);
  }
}
