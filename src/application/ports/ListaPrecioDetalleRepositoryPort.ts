export interface ListaPrecioDetalleRecord {
  id: string;
  listaPrecioId: string;
  itemId: string;
  precioUnitario: string;
}

export interface UpsertListaPrecioDetalleInput {
  listaPrecioId: string;
  itemId: string;
  precioUnitario: string;
  actorId?: string | null;
}

export interface ListaPrecioDetalleRepositoryPort {
  upsert(input: UpsertListaPrecioDetalleInput): Promise<ListaPrecioDetalleRecord>;
  listarPorLista(listaPrecioId: string): Promise<ListaPrecioDetalleRecord[]>;
  buscarPrecio(listaPrecioId: string, itemId: string): Promise<ListaPrecioDetalleRecord | null>;
}
