import type { CatalogRepositoryPort, ListaPrecioRecord } from '../../ports/CatalogRepositoryPort';

export class ListarListasPrecio {
  constructor(private readonly catalogos: CatalogRepositoryPort) {}

  async ejecutar(): Promise<ListaPrecioRecord[]> {
    return this.catalogos.listListasPrecio();
  }
}
