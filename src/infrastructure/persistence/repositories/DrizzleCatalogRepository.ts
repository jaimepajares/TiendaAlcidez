import { asc, eq } from 'drizzle-orm';
import type { PostgresJsDatabase } from 'drizzle-orm/postgres-js';
import type {
  ActualizarItemInput,
  BancoRecord,
  CatalogRepositoryPort,
  CategoriaClienteRecord,
  CategoriaProveedorRecord,
  CrearItemInput,
  DepartamentoRecord,
  ImpuestoRecord,
  ItemRecord,
  ListCatalogsOptions,
  ListaPrecioRecord,
  MonedaRecord,
  MunicipioRecord,
  PaisRecord,
  ParametroSistemaRecord,
  ZonaRecord,
} from '../../../application/ports/CatalogRepositoryPort';
import type { TipoImpuesto } from '../../../domain/value-objects/tax';
import * as schema from '../schema';

type Database = PostgresJsDatabase<typeof schema>;

/**
 * Columnas públicas de los catálogos con auditoría. Se proyectan de forma
 * explícita para no filtrar `created_at`/`created_by`/`updated_at`/`updated_by`
 * (T4) a través del puerto de lectura.
 */
const bancoColumns = {
  id: schema.banco.id,
  nombre: schema.banco.nombre,
  codigo: schema.banco.codigo,
  activo: schema.banco.activo,
};

const zonaColumns = {
  id: schema.zona.id,
  nombre: schema.zona.nombre,
  descripcion: schema.zona.descripcion,
  activo: schema.zona.activo,
};

const listaPrecioColumns = {
  id: schema.listaPrecio.id,
  nombre: schema.listaPrecio.nombre,
  monedaCodigo: schema.listaPrecio.monedaCodigo,
  esDefault: schema.listaPrecio.esDefault,
  activo: schema.listaPrecio.activo,
};

const categoriaClienteColumns = {
  id: schema.categoriaCliente.id,
  nombre: schema.categoriaCliente.nombre,
  listaPrecioId: schema.categoriaCliente.listaPrecioId,
  descuentoMaxPct: schema.categoriaCliente.descuentoMaxPct,
  activo: schema.categoriaCliente.activo,
};

const categoriaProveedorColumns = {
  id: schema.categoriaProveedor.id,
  nombre: schema.categoriaProveedor.nombre,
  activo: schema.categoriaProveedor.activo,
};

const impuestoColumns = {
  id: schema.impuesto.id,
  codigo: schema.impuesto.codigo,
  nombre: schema.impuesto.nombre,
  tipo: schema.impuesto.tipo,
  tasa: schema.impuesto.tasa,
  incluidoEnPrecio: schema.impuesto.incluidoEnPrecio,
  vigenteDesde: schema.impuesto.vigenteDesde,
  vigenteHasta: schema.impuesto.vigenteHasta,
};

const itemColumns = {
  id: schema.item.id,
  codigo: schema.item.codigo,
  nombre: schema.item.nombre,
  descripcion: schema.item.descripcion,
  activo: schema.item.activo,
};

const parametroSistemaColumns = {
  clave: schema.parametroSistema.clave,
  valor: schema.parametroSistema.valor,
  descripcion: schema.parametroSistema.descripcion,
};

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
      .select(bancoColumns)
      .from(schema.banco)
      .where(options.includeInactive ? undefined : eq(schema.banco.activo, true))
      .orderBy(asc(schema.banco.nombre));
  }

  async listZonas(options: ListCatalogsOptions = {}): Promise<ZonaRecord[]> {
    return this.db
      .select(zonaColumns)
      .from(schema.zona)
      .where(options.includeInactive ? undefined : eq(schema.zona.activo, true))
      .orderBy(asc(schema.zona.nombre));
  }

  async listListasPrecio(options: ListCatalogsOptions = {}): Promise<ListaPrecioRecord[]> {
    return this.db
      .select(listaPrecioColumns)
      .from(schema.listaPrecio)
      .where(options.includeInactive ? undefined : eq(schema.listaPrecio.activo, true))
      .orderBy(asc(schema.listaPrecio.nombre));
  }

  async listCategoriasCliente(
    options: ListCatalogsOptions = {},
  ): Promise<CategoriaClienteRecord[]> {
    return this.db
      .select(categoriaClienteColumns)
      .from(schema.categoriaCliente)
      .where(options.includeInactive ? undefined : eq(schema.categoriaCliente.activo, true))
      .orderBy(asc(schema.categoriaCliente.nombre));
  }

  async listCategoriasProveedor(
    options: ListCatalogsOptions = {},
  ): Promise<CategoriaProveedorRecord[]> {
    return this.db
      .select(categoriaProveedorColumns)
      .from(schema.categoriaProveedor)
      .where(options.includeInactive ? undefined : eq(schema.categoriaProveedor.activo, true))
      .orderBy(asc(schema.categoriaProveedor.nombre));
  }

  async listImpuestos(): Promise<ImpuestoRecord[]> {
    const rows = await this.db
      .select(impuestoColumns)
      .from(schema.impuesto)
      .orderBy(asc(schema.impuesto.codigo));

    return rows.map((row) => ({ ...row, tipo: row.tipo as TipoImpuesto }));
  }

  async listItems(options: ListCatalogsOptions = {}): Promise<ItemRecord[]> {
    return this.db
      .select(itemColumns)
      .from(schema.item)
      .where(options.includeInactive ? undefined : eq(schema.item.activo, true))
      .orderBy(asc(schema.item.nombre));
  }

  async obtenerParametro(clave: string): Promise<ParametroSistemaRecord | null> {
    const [row] = await this.db
      .select(parametroSistemaColumns)
      .from(schema.parametroSistema)
      .where(eq(schema.parametroSistema.clave, clave))
      .limit(1);

    return row ?? null;
  }

  async crearItem(input: CrearItemInput): Promise<ItemRecord> {
    const [row] = await this.db
      .insert(schema.item)
      .values({
        codigo: input.codigo.trim(),
        nombre: input.nombre.trim(),
        descripcion: input.descripcion?.trim() || null,
        activo: input.activo ?? true,
      })
      .returning(itemColumns);
    return row!;
  }

  async actualizarItem(id: string, input: ActualizarItemInput): Promise<ItemRecord | null> {
    const valores: Partial<typeof schema.item.$inferInsert> = {};
    if (input.codigo !== undefined) valores.codigo = input.codigo.trim();
    if (input.nombre !== undefined) valores.nombre = input.nombre.trim();
    if (input.descripcion !== undefined) valores.descripcion = input.descripcion?.trim() || null;
    if (input.activo !== undefined) valores.activo = input.activo;
    if (Object.keys(valores).length === 0) {
      const [actual] = await this.db.select(itemColumns).from(schema.item).where(eq(schema.item.id, id)).limit(1);
      return actual ?? null;
    }
    valores.updatedAt = new Date();
    const [row] = await this.db
      .update(schema.item)
      .set(valores)
      .where(eq(schema.item.id, id))
      .returning(itemColumns);
    return row ?? null;
  }
}
