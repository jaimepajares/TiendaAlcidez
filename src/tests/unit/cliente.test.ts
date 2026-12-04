import { describe, expect, it } from 'vitest';
import { Cliente } from '../../domain/entities/Cliente';
import { Money } from '../../domain/value-objects/Money';

const NIT_VALIDO = '0614-050707-104-8';
const DUI_VALIDO = '00016297-5';

describe('Cliente', () => {
  it('crea una persona natural y normaliza identificadores', () => {
    const cliente = Cliente.crear({
      tipoPersona: 'natural',
      nombres: '  Ana  ',
      apellidos: 'Pérez',
      nit: NIT_VALIDO,
      dui: DUI_VALIDO,
      limiteCredito: Money.fromDecimalString('250.00'),
      diasPlazo: 30,
    });

    expect(cliente.nombres).toBe('Ana');
    expect(cliente.apellidos).toBe('Pérez');
    expect(cliente.nit?.valor).toBe('06140507071048');
    expect(cliente.dui?.valor).toBe('000162975');
    expect(cliente.razonSocial).toBeNull();
    expect(cliente.limiteCredito.toDecimalString()).toBe('250.00');
    expect(cliente.diasPlazo.valor).toBe(30);
    expect(cliente.estado).toBe('activo');
    expect(cliente.activo).toBe(true);
    expect(cliente.createdAt).toBeInstanceOf(Date);
    expect(cliente.updatedAt).toBeInstanceOf(Date);
  });

  it('crea una persona jurídica con razón social y NRC', () => {
    const cliente = Cliente.crear({
      tipoPersona: 'juridica',
      razonSocial: '  Distribuidora X, S.A. de C.V.  ',
      nit: NIT_VALIDO,
      nrc: '01234567',
      esContribuyenteIva: true,
      esAgenteRetencion: true,
    });

    expect(cliente.razonSocial).toBe('Distribuidora X, S.A. de C.V.');
    expect(cliente.nrc?.valor).toBe('01234567');
    expect(cliente.esContribuyenteIva).toBe(true);
    expect(cliente.esAgenteRetencion).toBe(true);
    expect(cliente.esAgentePercepcion).toBe(false);
    expect(cliente.nombres).toBeNull();
    expect(cliente.apellidos).toBeNull();
  });

  it('permite una persona natural sin identificadores fiscales', () => {
    const cliente = Cliente.crear({
      tipoPersona: 'natural',
      nombres: 'Juan',
      apellidos: 'López',
    });

    expect(cliente.nit).toBeNull();
    expect(cliente.nrc).toBeNull();
    expect(cliente.dui).toBeNull();
    expect(cliente.pasaporte).toBeNull();
    expect(cliente.limiteCredito.isZero()).toBe(true);
    expect(cliente.diasPlazo.valor).toBe(0);
  });

  it('rechaza una persona jurídica sin razón social', () => {
    expect(() =>
      Cliente.crear({ tipoPersona: 'juridica', nit: NIT_VALIDO }),
    ).toThrow(/razón social/i);
  });

  it('rechaza una persona natural sin nombres o sin apellidos', () => {
    expect(() => Cliente.crear({ tipoPersona: 'natural', nombres: 'Ana' })).toThrow(
      /nombres y apellidos/i,
    );
    expect(() => Cliente.crear({ tipoPersona: 'natural', apellidos: 'Pérez' })).toThrow(
      /nombres y apellidos/i,
    );
  });

  it('rechaza identificadores fiscales con formato inválido', () => {
    expect(() =>
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        nit: '0614-050707-104-0',
      }),
    ).toThrow(/NIT inválido/);

    expect(() =>
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        dui: '00016297-4',
      }),
    ).toThrow(/DUI inválido/);

    expect(() =>
      Cliente.crear({
        tipoPersona: 'juridica',
        razonSocial: 'Distribuidora X',
        nrc: '123456789',
      }),
    ).toThrow(/NRC inválido/);

    expect(() =>
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        pasaporte: 'ab',
      }),
    ).toThrow(/Pasaporte inválido/);
  });

  it('rechaza límite de crédito negativo', () => {
    expect(() =>
      Cliente.crear({
        tipoPersona: 'natural',
        nombres: 'Ana',
        apellidos: 'Pérez',
        limiteCredito: Money.fromCents(-1),
      }),
    ).toThrow(/límite de crédito no puede ser negativo/i);
  });

  it('rechaza días de plazo negativos o fraccionarios', () => {
    expect(() =>
      Cliente.crear({ tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Pérez', diasPlazo: -1 }),
    ).toThrow(/Días de plazo inválidos/);

    expect(() =>
      Cliente.crear({ tipoPersona: 'natural', nombres: 'Ana', apellidos: 'Pérez', diasPlazo: 1.5 }),
    ).toThrow(/Días de plazo inválidos/);
  });

  it('actualiza condiciones sin alterar identidad ni fecha de creación', () => {
    const actorId = crypto.randomUUID();
    const original = Cliente.crear({
      tipoPersona: 'natural',
      nombres: 'Ana',
      apellidos: 'Pérez',
      limiteCredito: Money.fromDecimalString('250.00'),
      diasPlazo: 30,
    });

    const actualizado = original.actualizar({
      estado: 'suspendido',
      limiteCredito: Money.fromDecimalString('500.00'),
      diasPlazo: 60,
      updatedBy: actorId,
    });

    expect(actualizado.id).toBe(original.id);
    expect(actualizado.createdAt).toBe(original.createdAt);
    expect(actualizado.createdBy).toBeNull();
    expect(actualizado.updatedBy).toBe(actorId);
    expect(actualizado.estado).toBe('suspendido');
    expect(actualizado.limiteCredito.toDecimalString()).toBe('500.00');
    expect(actualizado.diasPlazo.valor).toBe(60);
    expect(actualizado.updatedAt.getTime()).toBeGreaterThanOrEqual(original.updatedAt.getTime());
  });
});
