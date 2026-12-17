import type { CatalogRepositoryPort, CrearItemInput, ItemRecord } from '../../ports/CatalogRepositoryPort';

export class CrearItem {
  constructor(private readonly catalogo: CatalogRepositoryPort) {}

  async ejecutar(input: CrearItemInput): Promise<ItemRecord> {
    if (!input.codigo?.trim()) throw new Error('El código del ítem es obligatorio');
    if (!input.nombre?.trim()) throw new Error('El nombre del ítem es obligatorio');
    return this.catalogo.crearItem(input);
  }
}
