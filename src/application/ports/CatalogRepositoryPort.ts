import type { TipoImpuesto } from '../../domain/value-objects/tax';

export interface PaisRecord {
  codigo: string;
  nombre: string;
}

export interface DepartamentoRecord {
  id: string;
  paisCodigo: string;
  codigo: string;
  nombre: string;
}

export interface MunicipioRecord {
  id: string;
  departamentoId: string;
  codigo: string;
  nombre: string;
}

export interface MonedaRecord {
  codigo: string;
  nombre: string;
  simbolo: string;
  decimales: number;
}

export interface BancoRecord {
  id: string;
  nombre: string;
  codigo: string | null;
  activo: boolean;
}

export interface ZonaRecord {
  id: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface ListaPrecioRecord {
  id: string;
  nombre: string;
  monedaCodigo: string;
  esDefault: boolean;
  activo: boolean;
}

export interface CategoriaClienteRecord {
  id: string;
  nombre: string;
  listaPrecioId: string;
  descuentoMaxPct: string;
  activo: boolean;
}

export interface CategoriaProveedorRecord {
  id: string;
  nombre: string;
  activo: boolean;
}

export interface ImpuestoRecord {
  id: string;
  codigo: string;
  nombre: string;
  tipo: TipoImpuesto;
  tasa: string;
  incluidoEnPrecio: boolean;
  vigenteDesde: string;
  vigenteHasta: string | null;
}

export interface ItemRecord {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

export interface CrearItemInput {
  codigo: string;
  nombre: string;
  descripcion?: string | null;
  activo?: boolean;
}

export interface ActualizarItemInput {
  codigo?: string;
  nombre?: string;
  descripcion?: string | null;
  activo?: boolean;
}

export interface ParametroSistemaRecord {
  clave: string;
  valor: string;
  descripcion: string | null;
}

export interface ListCatalogsOptions {
  /** Por defecto los catálogos editables devuelven solo registros activos. */
  includeInactive?: boolean;
}

/**
 * Puerto de lectura de catálogos de Fase 1. No hay escritura en T2: los
 * catálogos se administran por seed o por migración hasta que existan sus
 * casos de uso.
 */
export interface CatalogRepositoryPort {
  listPaises(): Promise<PaisRecord[]>;
  listDepartamentos(paisCodigo: string): Promise<DepartamentoRecord[]>;
  listMunicipios(departamentoId: string): Promise<MunicipioRecord[]>;
  listMonedas(): Promise<MonedaRecord[]>;
  listBancos(options?: ListCatalogsOptions): Promise<BancoRecord[]>;
  listZonas(options?: ListCatalogsOptions): Promise<ZonaRecord[]>;
  listListasPrecio(options?: ListCatalogsOptions): Promise<ListaPrecioRecord[]>;
  listCategoriasCliente(options?: ListCatalogsOptions): Promise<CategoriaClienteRecord[]>;
  listCategoriasProveedor(options?: ListCatalogsOptions): Promise<CategoriaProveedorRecord[]>;
  listImpuestos(): Promise<ImpuestoRecord[]>;
  listItems(options?: ListCatalogsOptions): Promise<ItemRecord[]>;
  obtenerParametro(clave: string): Promise<ParametroSistemaRecord | null>;
  crearItem(input: CrearItemInput): Promise<ItemRecord>;
  actualizarItem(id: string, input: ActualizarItemInput): Promise<ItemRecord | null>;
}
