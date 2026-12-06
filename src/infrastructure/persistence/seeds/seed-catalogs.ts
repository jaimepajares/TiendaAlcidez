import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import * as data from './catalogs.data';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

/**
 * Siembra los catálogos de Fase 1 de forma idempotente.
 *
 * Usa `ON CONFLICT DO NOTHING` en lugar de `DO UPDATE`: un segundo arranque no
 * pisa ajustes que administración haya hecho sobre los registros sembrados.
 * Todo corre en una transacción para no dejar catálogos a medias.
 */
export async function seedCatalogs(db: Database): Promise<void> {
  await db.transaction(async (tx) => {
    await tx
      .insert(schema.pais)
      .values([...data.paises])
      .onConflictDoNothing();

    await tx
      .insert(schema.departamento)
      .values([...data.departamentos].map((d) => ({ paisCodigo: 'SV', ...d })))
      .onConflictDoNothing();

    const departamentos = await tx
      .select({ id: schema.departamento.id, codigo: schema.departamento.codigo })
      .from(schema.departamento);
    const departamentoIdPorCodigo = new Map(departamentos.map((d) => [d.codigo, d.id]));

    await tx
      .insert(schema.municipio)
      .values(
        data.municipios.map((m) => {
          const departamentoId = departamentoIdPorCodigo.get(m.departamentoCodigo);
          if (!departamentoId) {
            throw new Error(`Municipio ${m.codigo}: departamento ${m.departamentoCodigo} no existe`);
          }
          return { departamentoId, codigo: m.codigo, nombre: m.nombre };
        }),
      )
      .onConflictDoNothing();

    await tx
      .insert(schema.moneda)
      .values([...data.monedas])
      .onConflictDoNothing();

    await tx
      .insert(schema.listaPrecio)
      .values([...data.listasPrecio])
      .onConflictDoNothing();

    const listas = await tx
      .select({ id: schema.listaPrecio.id, nombre: schema.listaPrecio.nombre })
      .from(schema.listaPrecio);
    const listaIdPorNombre = new Map(listas.map((l) => [l.nombre, l.id]));

    await tx
      .insert(schema.categoriaCliente)
      .values(
        data.categoriasCliente.map((c) => {
          const listaPrecioId = listaIdPorNombre.get(c.listaPrecioNombre);
          if (!listaPrecioId) {
            throw new Error(`Categoría ${c.nombre}: lista ${c.listaPrecioNombre} no existe`);
          }
          return { nombre: c.nombre, listaPrecioId };
        }),
      )
      .onConflictDoNothing();

    await tx
      .insert(schema.categoriaProveedor)
      .values([...data.categoriasProveedor])
      .onConflictDoNothing();

    await tx
      .insert(schema.banco)
      .values([...data.bancos])
      .onConflictDoNothing();

    await tx
      .insert(schema.zona)
      .values([...data.zonas])
      .onConflictDoNothing();

    await tx
      .insert(schema.impuesto)
      .values([...data.impuestos])
      .onConflictDoNothing();

    await tx
      .insert(schema.parametroSistema)
      .values([...data.parametrosSistema])
      .onConflictDoNothing();
  });
}
