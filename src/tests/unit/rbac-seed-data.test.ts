import { describe, expect, it } from 'vitest';
import { permisos, roles } from '../../infrastructure/persistence/seeds/rbac.data';

const PERMISOS_RELEVANTES = [
  'cliente.crear',
  'cliente.credito.aprobar',
  'proveedor.crear',
  'proveedor.cuenta.aprobar',
];

describe('datos semilla de RBAC', () => {
  it('incluye los permisos relevantes de la especificación, sin duplicados', () => {
    const codigos = permisos.map((permiso) => permiso.codigo);

    expect(codigos).toHaveLength(new Set(codigos).size);
    for (const codigo of PERMISOS_RELEVANTES) {
      expect(codigos).toContain(codigo);
    }
  });

  it('define roles únicos que solo referencian permisos existentes', () => {
    const nombres = roles.map((rol) => rol.nombre);
    expect(nombres).toHaveLength(new Set(nombres).size);

    const codigos = new Set(permisos.map((permiso) => permiso.codigo));
    for (const rol of roles) {
      expect(rol.nombre.trim().length).toBeGreaterThan(0);
      expect(rol.permisos.length).toBeGreaterThan(0);
      for (const codigo of rol.permisos) {
        expect(codigos, `rol ${rol.nombre}`).toContain(codigo);
      }
    }
  });

  it('da al Administrador todos los permisos sembrados', () => {
    const administrador = roles.find((rol) => rol.nombre === 'Administrador');

    expect(administrador).toBeDefined();
    expect([...administrador!.permisos].sort()).toEqual(
      permisos.map((permiso) => permiso.codigo).sort(),
    );
  });
});
