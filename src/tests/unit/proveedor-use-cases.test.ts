import { describe, expect, it } from 'vitest';
import { PermissionGuard } from '../../application/services/PermissionGuard';
import { ActualizarProveedor } from '../../application/use-cases/proveedor/ActualizarProveedor';
import { CrearProveedor } from '../../application/use-cases/proveedor/CrearProveedor';
import { HomologarCuentaProveedor } from '../../application/use-cases/proveedor/HomologarCuentaProveedor';
import { ListarProveedores } from '../../application/use-cases/proveedor/ListarProveedores';
import { ObtenerProveedor } from '../../application/use-cases/proveedor/ObtenerProveedor';
import { Proveedor } from '../../domain/entities/Proveedor';
import { ForbiddenError } from '../../domain/errors/ForbiddenError';
import { NotFoundError } from '../../domain/errors/NotFoundError';
import { ValidationError } from '../../domain/errors/ValidationError';
import { FakeAuditRepository, FakePermissionRepository, FakeProveedorRepository } from '../support/fakes';

const USUARIO = '11111111-1111-4111-8111-111111111111';
const BANCO = '22222222-2222-4222-8222-222222222222';

function entorno(permisos: readonly string[]) {
  const repo = new FakeProveedorRepository();
  const auditoria = new FakeAuditRepository();
  const guard = new PermissionGuard(new FakePermissionRepository(permisos));

  return {
    repo,
    auditoria,
    crear: new CrearProveedor(repo, auditoria, guard),
    actualizar: new ActualizarProveedor(repo, auditoria, guard),
    homologarCuenta: new HomologarCuentaProveedor(repo, auditoria, guard),
    obtener: new ObtenerProveedor(repo),
    listar: new ListarProveedores(repo),
  };
}

function sembrar(repo: FakeProveedorRepository, homologada = false): Proveedor {
  const proveedor = Proveedor.crear({
    tipoPersona: 'juridica',
    razonSocial: 'Insumos del Norte, S.A. de C.V.',
    nit: '0614-050707-104-8',
    cuentasBancarias: [
      {
        bancoId: BANCO,
        tipoCuenta: 'corriente',
        numeroCuenta: '000123456',
        titular: 'Insumos del Norte, S.A. de C.V.',
        esPrincipal: true,
        homologada,
      },
    ],
  });
  repo.items.set(proveedor.id, proveedor);
  return proveedor;
}

const BASE = {
  tipoPersona: 'juridica' as const,
  razonSocial: 'Insumos del Norte, S.A. de C.V.',
};

const CUENTA = {
  bancoId: BANCO,
  tipoCuenta: 'corriente' as const,
  numeroCuenta: '000123456',
  titular: 'Insumos del Norte, S.A. de C.V.',
  esPrincipal: true,
};

describe('casos de uso de proveedor', () => {
  it('crea un proveedor, audita el alta y nunca homologa cuentas nuevas', async () => {
    const { crear, auditoria, repo } = entorno(['proveedor.crear', 'proveedor.cuenta.aprobar']);

    const proveedor = await crear.ejecutar({
      usuarioId: USUARIO,
      ...BASE,
      nit: '0614-050707-104-8',
      cuentasBancarias: [CUENTA],
    });

    expect(proveedor.nit?.valor).toBe('06140507071048');
    expect(proveedor.createdBy).toBe(USUARIO);
    expect(proveedor.cuentasBancarias[0]?.homologada).toBe(false);
    expect(repo.items.get(proveedor.id)).toBeDefined();
    expect(auditoria.entries).toHaveLength(1);
    expect(auditoria.entries[0]).toMatchObject({ accion: 'crear', entidad: 'proveedor' });
    // El número de cuenta nunca viaja al audit_log.
    expect(JSON.stringify(auditoria.entries[0]!.cambios)).not.toContain('000123456');
  });

  it('exige proveedor.cuenta.aprobar para registrar cuentas bancarias', async () => {
    const { crear, repo, auditoria } = entorno(['proveedor.crear']);

    const error = await crear
      .ejecutar({ usuarioId: USUARIO, ...BASE, cuentasBancarias: [CUENTA] })
      .catch((e: unknown) => e);

    expect(error).toBeInstanceOf(ForbiddenError);
    expect((error as ForbiddenError).codigo).toBe('proveedor.cuenta.aprobar');
    expect(repo.items.size).toBe(0);
    expect(auditoria.entries).toHaveLength(0);
  });

  it('niega el alta sin proveedor.crear', async () => {
    const { crear } = entorno([]);

    await expect(crear.ejecutar({ usuarioId: USUARIO, ...BASE })).rejects.toBeInstanceOf(
      ForbiddenError,
    );
  });

  it('rechaza datos inválidos como ValidationError', async () => {
    const { crear } = entorno(['proveedor.crear']);

    const sinRazonSocial = await crear
      .ejecutar({ usuarioId: USUARIO, tipoPersona: 'juridica' })
      .catch((e: unknown) => e);
    expect(sinRazonSocial).toBeInstanceOf(ValidationError);

    const nitInvalido = await crear
      .ejecutar({ usuarioId: USUARIO, ...BASE, nit: '0614-050707-104-0' })
      .catch((e: unknown) => e);
    expect(nitInvalido).toBeInstanceOf(ValidationError);
  });

  it('edita datos generales con proveedor.crear y audita el diff', async () => {
    const { actualizar, auditoria, repo } = entorno(['proveedor.crear']);
    const proveedor = sembrar(repo);
    auditoria.entries.length = 0;

    const actualizado = await actualizar.ejecutar({
      usuarioId: USUARIO,
      id: proveedor.id,
      diasPlazo: 45,
    });

    expect(actualizado.diasPlazo.valor).toBe(45);
    expect(auditoria.entries).toHaveLength(1);
    expect(auditoria.entries[0]).toMatchObject({
      accion: 'actualizar',
      cambios: { diasPlazo: { antes: 0, despues: 45 } },
    });
  });

  it('exige proveedor.cuenta.aprobar para modificar cuentas y reinicia la homologación', async () => {
    const sinPermiso = entorno(['proveedor.crear']);
    const proveedor = sembrar(sinPermiso.repo, true);
    const cuenta = proveedor.cuentasBancarias[0]!;

    const denegado = await sinPermiso.actualizar
      .ejecutar({
        usuarioId: USUARIO,
        id: proveedor.id,
        cuentasBancarias: [{ id: cuenta.id, ...CUENTA, numeroCuenta: '000999999' }],
      })
      .catch((e: unknown) => e);

    expect(denegado).toBeInstanceOf(ForbiddenError);
    expect((denegado as ForbiddenError).codigo).toBe('proveedor.cuenta.aprobar');

    const conPermiso = entorno(['proveedor.crear', 'proveedor.cuenta.aprobar']);
    const proveedor2 = sembrar(conPermiso.repo, true);
    const cuenta2 = proveedor2.cuentasBancarias[0]!;
    conPermiso.auditoria.entries.length = 0;

    const actualizado = await conPermiso.actualizar.ejecutar({
      usuarioId: USUARIO,
      id: proveedor2.id,
      cuentasBancarias: [{ id: cuenta2.id, ...CUENTA, numeroCuenta: '000999999' }],
    });

    expect(actualizado.cuentasBancarias[0]?.numeroCuenta).toBe('000999999');
    expect(actualizado.cuentasBancarias[0]?.homologada).toBe(false);
    expect(conPermiso.auditoria.entries).toHaveLength(1);
    expect(conPermiso.auditoria.entries[0]).toMatchObject({ accion: 'actualizar_cuentas' });
    expect(JSON.stringify(conPermiso.auditoria.entries[0]!.cambios)).not.toContain('000999999');
  });

  it('conserva la homologación cuando el número y el banco no cambian', async () => {
    const { actualizar, repo } = entorno(['proveedor.crear', 'proveedor.cuenta.aprobar']);
    const proveedor = sembrar(repo, true);
    const cuenta = proveedor.cuentasBancarias[0]!;

    const actualizado = await actualizar.ejecutar({
      usuarioId: USUARIO,
      id: proveedor.id,
      cuentasBancarias: [{ id: cuenta.id, ...CUENTA, titular: 'Insumos del Norte S.A.' }],
    });

    expect(actualizado.cuentasBancarias[0]?.titular).toBe('Insumos del Norte S.A.');
    expect(actualizado.cuentasBancarias[0]?.homologada).toBe(true);
  });

  it('homologa una cuenta solo con proveedor.cuenta.aprobar y lo audita', async () => {
    const sinPermiso = entorno(['proveedor.crear']);
    const proveedor = sembrar(sinPermiso.repo);
    const cuenta = proveedor.cuentasBancarias[0]!;

    await expect(
      sinPermiso.homologarCuenta.ejecutar({
        usuarioId: USUARIO,
        proveedorId: proveedor.id,
        cuentaId: cuenta.id,
      }),
    ).rejects.toBeInstanceOf(ForbiddenError);

    const conPermiso = entorno(['proveedor.cuenta.aprobar']);
    const proveedor2 = sembrar(conPermiso.repo);
    const cuenta2 = proveedor2.cuentasBancarias[0]!;
    conPermiso.auditoria.entries.length = 0;

    const actualizado = await conPermiso.homologarCuenta.ejecutar({
      usuarioId: USUARIO,
      proveedorId: proveedor2.id,
      cuentaId: cuenta2.id,
    });

    expect(actualizado.cuentasBancarias[0]?.homologada).toBe(true);
    expect(conPermiso.auditoria.entries[0]).toMatchObject({
      accion: 'homologar_cuenta',
      cambios: { cuentaId: cuenta2.id, homologada: { antes: false, despues: true } },
    });
  });

  it('consulta y lista proveedores, y falla con NotFoundError si no existe', async () => {
    const { obtener, listar, repo } = entorno([]);
    const proveedor = sembrar(repo);

    await expect(obtener.ejecutar(proveedor.id)).resolves.toMatchObject({ id: proveedor.id });
    await expect(listar.ejecutar()).resolves.toHaveLength(1);

    await expect(
      obtener.ejecutar('00000000-0000-4000-8000-000000000000'),
    ).rejects.toBeInstanceOf(NotFoundError);
  });
});
