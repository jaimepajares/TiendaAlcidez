import type { Cliente } from '../../../domain/entities/Cliente';
import { NotFoundError } from '../../../domain/errors/NotFoundError';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';

/**
 * Consulta de un cliente por id (T6 de `Docs/plan_implementacion.md`).
 *
 * La lectura no exige permiso en Fase 1: la autenticación completa queda fuera
 * de alcance (D11) y no hay permiso de lectura sembrado.
 */
export class ObtenerCliente {
  constructor(private readonly clientes: ClienteRepositoryPort) {}

  async ejecutar(id: string): Promise<Cliente> {
    const cliente = await this.clientes.buscarPorId(id);
    if (!cliente) {
      throw new NotFoundError(`Cliente no encontrado: ${id}`);
    }
    return cliente;
  }
}
