import type { CatalogRepositoryPort, ItemRecord } from '../../ports/CatalogRepositoryPort';

export class ListarItems {
  constructor(private readonly catalogo: CatalogRepositoryPort) {}

  async ejecutar(includeInactive = false): Promise<ItemRecord[]> {
    return this.catalogo.listItems({ includeInactive });
  }
}
