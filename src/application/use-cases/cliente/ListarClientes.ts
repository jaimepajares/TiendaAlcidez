import type { Cliente } from '../../../domain/entities/Cliente';
import type { ClienteRepositoryPort } from '../../ports/ClienteRepositoryPort';

/**
 * Listado de clientes (T6 de `Docs/plan_implementacion.md`).
 *
 * La lectura no exige permiso en Fase 1: la autenticación completa queda fuera
 * de alcance (D11) y no hay permiso de lectura sembrado.
 */
export class ListarClientes {
  constructor(private readonly clientes: ClienteRepositoryPort) {}

  ejecutar(): Promise<Cliente[]> {
    return this.clientes.listar();
  }
}
