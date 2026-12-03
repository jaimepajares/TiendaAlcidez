import { asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type {
  BancoRecord,
  CatalogRepositoryPort,
  CategoriaClienteRecord,
  CategoriaProveedorRecord,
  DepartamentoRecord,
  ImpuestoRecord,
  ListCatalogsOptions,
  ListaPrecioRecord,
  MonedaRecord,
  MunicipioRecord,
  PaisRecord,
  ZonaRecord,
} from '../../../application/ports/CatalogRepositoryPort';
import type { TipoImpuesto } from '../../../domain/value-objects/tax';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

/**
 * Implementación de lectura de catálogos con Drizzle. Las columnas `numeric`
 * se exponen como `string` (no se convierten a `number`) para preservar la
 * precisión; el dominio las interpreta con `Money` cuando corresponde.
 */
export class DrizzleCatalogRepository implements CatalogRepositoryPort {
  constructor(private readonly db: Database) {}

  async listPaises(): Promise<PaisRecord[]> {
    return this.db.select().from(schema.pais).orderBy(asc(schema.pais.nombre));
  }

  async listDepartamentos(paisCodigo: string): Promise<DepartamentoRecord[]> {
    return this.db
      .select()
      .from(schema.departamento)
      .where(eq(schema.departamento.paisCodigo, paisCodigo))
      .orderBy(asc(schema.departamento.codigo));
  }

  async listMunicipios(departamentoId: string): Promise<MunicipioRecord[]> {
    return this.db
      .select()
      .from(schema.municipio)
      .where(eq(schema.municipio.departamentoId, departamentoId))
      .orderBy(asc(schema.municipio.nombre));
  }

  async listMonedas(): Promise<MonedaRecord[]> {
    return this.db.select().from(schema.moneda).orderBy(asc(schema.moneda.codigo));
  }

  async listBancos(options: ListCatalogsOptions = {}): Promise<BancoRecord[]> {
    return this.db
      .select()
      .from(schema.banco)
      .where(options.includeInactive ? undefined : eq(schema.banco.activo, true))
      .orderBy(asc(schema.banco.nombre));
  }

  async listZonas(options: ListCatalogsOptions = {}): Promise<ZonaRecord[]> {
    return this.db
      .select()
      .from(schema.zona)
      .where(options.includeInactive ? undefined : eq(schema.zona.activo, true))
      .orderBy(asc(schema.zona.nombre));
  }

  async listListasPrecio(options: ListCatalogsOptions = {}): Promise<ListaPrecioRecord[]> {
    return this.db
      .select()
      .from(schema.listaPrecio)
      .where(options.includeInactive ? undefined : eq(schema.listaPrecio.activo, true))
      .orderBy(asc(schema.listaPrecio.nombre));
  }

  async listCategoriasCliente(
    options: ListCatalogsOptions = {},
  ): Promise<CategoriaClienteRecord[]> {
    return this.db
      .select()
      .from(schema.categoriaCliente)
      .where(options.includeInactive ? undefined : eq(schema.categoriaCliente.activo, true))
      .orderBy(asc(schema.categoriaCliente.nombre));
  }

  async listCategoriasProveedor(
    options: ListCatalogsOptions = {},
  ): Promise<CategoriaProveedorRecord[]> {
    return this.db
      .select()
      .from(schema.categoriaProveedor)
      .where(options.includeInactive ? undefined : eq(schema.categoriaProveedor.activo, true))
      .orderBy(asc(schema.categoriaProveedor.nombre));
  }

  async listImpuestos(): Promise<ImpuestoRecord[]> {
    const rows = await this.db
      .select()
      .from(schema.impuesto)
      .orderBy(asc(schema.impuesto.codigo));

    return rows.map((row) => ({ ...row, tipo: row.tipo as TipoImpuesto }));
  }
}
