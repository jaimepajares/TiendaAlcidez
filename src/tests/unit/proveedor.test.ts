import { describe, expect, it } from 'vitest';
import { Proveedor } from '../../domain/entities/Proveedor';

const NIT_VALIDO = '0614-050707-104-8';

describe('entidad Proveedor', () => {
  it('crea una persona natural con identificadores normalizados y valores por defecto', () => {
    const proveedor = Proveedor.crear({
      tipoPersona: 'natural',
      nombres: 'Juan',
      apellidos: 'López',
      nit: NIT_VALIDO,
      nrc: '012345-6',
    });

    expect(proveedor.tipoPersona).toBe('natural');
    expect(proveedor.nit?.valor).toBe('06140507071048');
    expect(proveedor.nrc?.valor).toBe('0123456');
    expect(proveedor.tipoPagoPreferido).toBe('contado');
    expect(proveedor.diasPlazo.valor).toBe(0);
    expect(proveedor.monedaCodigo).toBe('USD');
    expect(proveedor.estado).toBe('activo');
    expect(proveedor.activo).toBe(true);
    expect(proveedor.contactos).toHaveLength(0);
  });

  it('exige razón social para persona jurídica y nombres y apellidos para natural', () => {
    expect(() => Proveedor.crear({ tipoPersona: 'juridica' })).toThrow(
      'Persona jurídica requiere razón social',
    );
    expect(() => Proveedor.crear({ tipoPersona: 'natural', nombres: 'Ana' })).toThrow(
      'Persona natural requiere nombres y apellidos',
    );
  });

  it('valida el NIT y el estado del proveedor', () => {
    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        nit: '0614-050707-104-0',
      }),
    ).toThrow('NIT inválido');

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        estado: 'moroso' as never,
      }),
    ).toThrow('Estado de proveedor inválido');
  });

  it('rechaza plazos negativos y códigos de moneda inválidos', () => {
    expect(() =>
      Proveedor.crear({ tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Pérez', diasPlazo: -1 }),
    ).toThrow('no puede ser negativo');

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        monedaCodigo: 'DOLAR',
      }),
    ).toThrow('Código de moneda inválido');
  });

  it('permite como máximo un contacto, una dirección y una cuenta principal', () => {
    const contacto = { tipoContacto: 'compras' as const, nombre: 'Ventas Uno' };

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        contactos: [
          { ...contacto, esPrincipal: true },
          { ...contacto, nombre: 'Ventas Dos', esPrincipal: true },
        ],
      }),
    ).toThrow('Solo puede haber un registro principal en contactos');

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        direcciones: [
          { tipoDireccion: 'fiscal', linea1: 'Calle 1', esPrincipal: true },
          { tipoDireccion: 'envio', linea1: 'Calle 2', esPrincipal: true },
        ],
      }),
    ).toThrow('Solo puede haber un registro principal en direcciones');

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        cuentasBancarias: [
          {
            bancoId: '11111111-1111-4111-8111-111111111111',
            tipoCuenta: 'ahorro',
            numeroCuenta: '000-1',
            titular: 'Ana Pérez',
            esPrincipal: true,
          },
          {
            bancoId: '11111111-1111-4111-8111-111111111111',
            tipoCuenta: 'corriente',
            numeroCuenta: '000-2',
            titular: 'Ana Pérez',
            esPrincipal: true,
          },
        ],
      }),
    ).toThrow('Solo puede haber un registro principal en cuentas bancarias');
  });

  it('normaliza la cuenta bancaria y exige número, titular y banco', () => {
    const cuenta = Proveedor.crear({
      tipoPersona: 'natural',
      nombres: 'Ana',
      apellidos: 'Pérez',
      cuentasBancarias: [
        {
          bancoId: '11111111-1111-4111-8111-111111111111',
          tipoCuenta: 'ahorro',
          numeroCuenta: '000123456',
          titular: 'Ana Pérez',
          monedaCodigo: 'usd',
          swiftIban: '  BACASVSX  ',
        },
      ],
    });

    expect(cuenta.cuentasBancarias[0]?.numeroCuenta).toBe('000123456');
    expect(cuenta.cuentasBancarias[0]?.monedaCodigo).toBe('USD');
    expect(cuenta.cuentasBancarias[0]?.swiftIban).toBe('BACASVSX');
    expect(cuenta.cuentasBancarias[0]?.homologada).toBe(false);

    expect(() =>
      Proveedor.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        cuentasBancarias: [
          {
            bancoId: '11111111-1111-4111-8111-111111111111',
            tipoCuenta: 'ahorro',
            numeroCuenta: '   ',
            titular: 'Ana Pérez',
          },
        ],
      }),
    ).toThrow('El número de cuenta es obligatorio');
  });

  it('actualiza el agregado conservando identidad y fechas, y permite cambiar la parte principal', () => {
    const proveedor = Proveedor.crear({
      tipoPersona: 'juridica',
      razonSocial: 'Insumos del Norte, S.A. de C.V.',
      contactos: [
        { tipoContacto: 'compras', nombre: 'Compras', esPrincipal: true },
        { tipoContacto: 'pagos', nombre: 'Pagos' },
      ],
    });

    const [principal, secundario] = proveedor.contactos;
    expect(principal?.esPrincipal).toBe(true);

    const actualizado = proveedor.actualizar({
      estado: 'bloqueado',
      contactos: [
        { id: principal!.id, tipoContacto: 'compras', nombre: 'Compras' },
        { id: secundario!.id, tipoContacto: 'pagos', nombre: 'Pagos', esPrincipal: true },
      ],
    });

    expect(actualizado.id).toBe(proveedor.id);
    expect(actualizado.createdAt.getTime()).toBe(proveedor.createdAt.getTime());
    expect(actualizado.estado).toBe('bloqueado');
    expect(actualizado.contactos.map((contacto) => contacto.esPrincipal)).toEqual([false, true]);
    expect(actualizado.contactos.map((contacto) => contacto.id)).toEqual([
      principal!.id,
      secundario!.id,
    ]);
  });
});
