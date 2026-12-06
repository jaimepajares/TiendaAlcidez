import { and, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type {
  ListaPrecioDetalleRecord,
  ListaPrecioDetalleRepositoryPort,
  UpsertListaPrecioDetalleInput,
} from '../../../application/ports/ListaPrecioDetalleRepositoryPort';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

export class DrizzleListaPrecioDetalleRepository implements ListaPrecioDetalleRepositoryPort {
  constructor(private readonly db: Database) {}

  async upsert(input: UpsertListaPrecioDetalleInput): Promise<ListaPrecioDetalleRecord> {
    const [row] = await this.db
      .insert(schema.listaPrecioDetalle)
      .values({
        listaPrecioId: input.listaPrecioId,
        itemId: input.itemId,
        precioUnitario: input.precioUnitario,
        createdBy: input.actorId ?? null,
        updatedBy: input.actorId ?? null,
      })
      .onConflictDoUpdate({
        target: [schema.listaPrecioDetalle.listaPrecioId, schema.listaPrecioDetalle.itemId],
        set: {
          precioUnitario: input.precioUnitario,
          updatedAt: new Date(),
          updatedBy: input.actorId ?? null,
        },
      })
      .returning();
    return this.map(row!);
  }

  async listarPorLista(listaPrecioId: string): Promise<ListaPrecioDetalleRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.listaPrecioDetalle)
      .where(eq(schema.listaPrecioDetalle.listaPrecioId, listaPrecioId));
    return rows.map((r) => this.map(r));
  }

  async buscarPrecio(listaPrecioId: string, itemId: string): Promise<ListaPrecioDetalleRecord | null> {
    const [row] = await this.db
      .select()
      .from(schema.listaPrecioDetalle)
      .where(
        and(
          eq(schema.listaPrecioDetalle.listaPrecioId, listaPrecioId),
          eq(schema.listaPrecioDetalle.itemId, itemId),
        ),
      )
      .limit(1);
    return row ? this.map(row) : null;
  }

  private map(row: typeof schema.listaPrecioDetalle.$inferSelect): ListaPrecioDetalleRecord {
    return {
      id: row.id,
      listaPrecioId: row.listaPrecioId,
      itemId: row.itemId,
      precioUnitario: row.precioUnitario,
    };
  }
}
