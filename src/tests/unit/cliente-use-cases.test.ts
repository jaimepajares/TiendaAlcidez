import { describe, expect, it } from 'vitest';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarCliente } from '../../application/use-cases/cliente/ActualizarCliente';
import { CambiarEstadoCliente } from '../../application/use-cases/cliente/CambiarEstadoCliente';
import { CrearCliente } from '../../application/use-cases/cliente/CrearCliente';
import { ListarClientes } from '../../application/use-cases/cliente/ListarClientes';
import { ObtenerCliente } from '../../application/use-cases/cliente/ObtenerCliente';
import { Cliente } from '../../domain/entities/Cliente';
import { ForbiddenError } from '../../domain/errors/ForbiddenError';
import { NotFoundError } from '../../domain/errors/NotFoundError';
import { ValidationError } from '../../domain/errors/ValidationError';
import { Money } from '../../domain/value-objects/Money';
import {
  FakeAuditRepository,
  FakeClienteRepository,
  FakePermissionRepository,
} from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';

function entorno(permisos: readonly string[]) {
  const repo = new FakeClienteRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));

  return {
    repo,
    auditoria,
    crear: new CrearCliente(repo, auditoria, guard),
    actualizar: new ActualizarCliente(repo, auditoria, guard),
    cambiarEstado: new CambiarEstadoCliente(repo, auditoria, guard),
    obtener: new ObtenerCliente(repo),
    listar: new ListarClientes(repo),
  };
}

function sembrar(repo: FakeClienteRepository): Cliente {
  const cliente = Cliente.crear({
    tipoPersona: 'natural',
    nombres: 'Ana',
    apellidos: 'Pérez',
    nit: '0614-050707-104-8',
    limiteCredito: Money.fromDecimalString('250.00'),
    diasPlazo: 30,
  });
  repo.items.set(cliente.id, cliente);
  return cliente;
}

const BASE = {
  tipoPersona: 'natural' as const,
  nombres: 'Ana',
  apellidos: 'Pérez',
};

describe('casos de uso de cliente', () => {
  it('crea un cliente y audita el alta con el actor', async () => {
    const { crear, auditoria, repo } = entorno(['cliente.crear']);

    const cliente = await crear.ejecutar({
      usuarioId: USUARIO,
      ...BASE,
      nit: '0614-050707-104-8',
      limiteCredito: '250.00',
      diasPlazo: 30,
    });

    expect(cliente.nit?.valor).toBe('06140507071048');
    expect(cliente.createdBy).toBe(USUARIO);
    expect(cliente.updatedBy).toBe(USUARIO);
    expect(repo.items.get(cliente.id)).toBeDefined();
    expect(auditoria.entries).toHaveLength(1);
    expect(auditoria.entries[0]).toMatchObject({
      actorId: USUARIO,
      entidad: 'cliente',
      entidadId: cliente.id,
      accion: 'crear',
    });
  });

  it('niega el alta sin el permiso cliente.crear', async () => {
    const { crear, auditoria, repo } = entorno([]);

    const error = await crear.ejecutar({ usuarioId: USUARIO, ...BASE }).catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect((error as ForbiddenError).codigo).toBe('cliente.crear');
    expect(repo.items.size).toBe(0);
    expect(auditoria.entries).toHaveLength(0);
  });

  it('rechaza datos inválidos como ValidationError', async () => {
    const { crear } = entorno(['cliente.crear']);

    const sinRazonSocial = await crear
      .ejecutar({ usuarioId: USUARIO, tipoPersona: 'juridica' })
      .catch((e: unknown) => e);
    expect(sinRazonSocial).toBeInstanceOf(ValidationError);

    const nitInvalido = await crear
      .ejecutar({ usuarioId: USUARIO, ...BASE, nit: '0614-050707-104-0' })
      .catch((e: unknown) => e);
    expect(nitInvalido).toBeInstanceOf(ValidationError);
  });

  it('edita datos generales con cliente.crear y audita el diff', async () => {
    const { actualizar, auditoria, repo } = entorno(['cliente.crear']);
    const cliente = sembrar(repo);
    auditoria.entries.length = 0;

    const actualizado = await actualizar.ejecutar({
      usuarioId: USUARIO,
      id: cliente.id,
      nombreComercial: 'Almacén Ana',
    });

    expect(actualizado.nombreComercial).toBe('Almacén Ana');
    expect(auditoria.entries).toHaveLength(1);
    expect(auditoria.entries[0]).toMatchObject({
      accion: 'actualizar',
      cambios: { nombreComercial: { antes: null, despues: 'Almacén Ana' } },
    });
  });

  it('exige cliente.credito.aprobar para tocar el límite o el plazo', async () => {
    const sinPermiso = entorno(['cliente.crear']);
    const cliente = sembrar(sinPermiso.repo);

    const denegado = await sinPermiso.actualizar
      .ejecutar({ usuarioId: USUARIO, id: cliente.id, limiteCredito: '500.00' })
      .catch((e: unknown) => e);

    expect(denegado).toBeInstanceOf(ForbiddenError);
    expect((denegado as ForbiddenError).codigo).toBe('cliente.credito.aprobar');

    const conPermiso = entorno(['cliente.credito.aprobar']);
    const cliente2 = sembrar(conPermiso.repo);
    conPermiso.auditoria.entries.length = 0;

    const aprobado = await conPermiso.actualizar.ejecutar({
      usuarioId: USUARIO,
      id: cliente2.id,
      limiteCredito: '500.00',
      diasPlazo: 60,
    });

    expect(aprobado.limiteCredito.toDecimalString()).toBe('500.00');
    expect(aprobado.diasPlazo.valor).toBe(60);
    expect(conPermiso.auditoria.entries[0]).toMatchObject({
      accion: 'cambiar_credito',
      cambios: {
        limiteCredito: { antes: '250.00', despues: '500.00' },
        diasPlazo: { antes: 30, despues: 60 },
      },
    });
  });

  it('cambia el estado solo con permiso de crédito y lo audita', async () => {
    const sinPermiso = entorno(['cliente.crear']);
    const cliente = sembrar(sinPermiso.repo);

    await expect(
      sinPermiso.cambiarEstado.ejecutar({
        usuarioId: USUARIO,
        id: cliente.id,
        estado: 'suspendido',
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const conPermiso = entorno(['cliente.credito.aprobar']);
    const cliente2 = sembrar(conPermiso.repo);
    conPermiso.auditoria.entries.length = 0;

    const actualizado = await conPermiso.cambiarEstado.ejecutar({
      usuarioId: USUARIO,
      id: cliente2.id,
      estado: 'bloqueado_mora',
    });

    expect(actualizado.estado).toBe('bloqueado_mora');
    expect(conPermiso.auditoria.entries[0]).toMatchObject({
      accion: 'cambiar_estado',
      cambios: { estado: { antes: 'activo', despues: 'bloqueado_mora' } },
    });
  });

  it('consulta y lista clientes, y falla con NotFoundError si no existe', async () => {
    const { obtener, listar, repo } = entorno([]);
    const cliente = sembrar(repo);

    await expect(obtener.ejecutar(cliente.id)).resolves.toMatchObject({ id: cliente.id });
    await expect(listar.ejecutar()).resolves.toHaveLength(1);

    await expect(
      obtener.ejecutar('00000000-0000-4000-8000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
