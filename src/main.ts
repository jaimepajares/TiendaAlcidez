import type { DatabaseHealthPort } from './application/ports/DatabaseHealthPort';
import { PermissionGuard } from './application/services/PermissionGuard';
import { ActualizarCliente } from './application/use-cases/cliente/ActualizarCliente';
import { CambiarEstadoCliente } from './application/use-cases/cliente/CambiarEstadoCliente';
import { CrearCliente } from './application/use-cases/cliente/CrearCliente';
import { ListarClientes } from './application/use-cases/cliente/ListarClientes';
import { ObtenerCliente } from './application/use-cases/cliente/ObtenerCliente';
import { ActualizarProveedor } from './application/use-cases/proveedor/ActualizarProveedor';
import { CrearProveedor } from './application/use-cases/proveedor/CrearProveedor';
import { HomologarCuentaProveedor } from './application/use-cases/proveedor/HomologarCuentaProveedor';
import { ListarProveedores } from './application/use-cases/proveedor/ListarProveedores';
import { ObtenerProveedor } from './application/use-cases/proveedor/ObtenerProveedor';
import { ActualizarCompraRequisicion } from './application/use-cases/compra-requisicion/ActualizarCompraRequisicion';
import { AnularCompraRequisicion } from './application/use-cases/compra-requisicion/AnularCompraRequisicion';
import { AprobarCompraRequisicion } from './application/use-cases/compra-requisicion/AprobarCompraRequisicion';
import { CrearCompraRequisicion } from './application/use-cases/compra-requisicion/CrearCompraRequisicion';
import { ListarCompraRequisiciones } from './application/use-cases/compra-requisicion/ListarCompraRequisiciones';
import { ObtenerCompraRequisicion } from './application/use-cases/compra-requisicion/ObtenerCompraRequisicion';
import { ActualizarCompraOrden } from './application/use-cases/compra-orden/ActualizarCompraOrden';
import { AnularCompraOrden } from './application/use-cases/compra-orden/AnularCompraOrden';
import { AprobarCompraOrden } from './application/use-cases/compra-orden/AprobarCompraOrden';
import { CrearCompraOrden } from './application/use-cases/compra-orden/CrearCompraOrden';
import { ListarCompraOrdenes } from './application/use-cases/compra-orden/ListarCompraOrdenes';
import { ObtenerCompraOrden } from './application/use-cases/compra-orden/ObtenerCompraOrden';
import { ConsultarAgingCxc } from './application/use-cases/finanzas/ConsultarAgingCxc';
import { ConsultarCxpPendientes } from './application/use-cases/finanzas/ConsultarCxpPendientes';
import { EvaluarMoraCxc } from './application/use-cases/finanzas/EvaluarMoraCxc';
import { RegistrarCobroCxc } from './application/use-cases/finanzas/RegistrarCobroCxc';
import { RegistrarPagoCxp } from './application/use-cases/finanzas/RegistrarPagoCxp';
import { ActualizarItem } from './application/use-cases/catalogo/ActualizarItem';
import { CrearItem } from './application/use-cases/catalogo/CrearItem';
import { ListarItems } from './application/use-cases/catalogo/ListarItems';
import { CrearVentaOrden } from './application/use-cases/venta-orden/CrearVentaOrden';
import { ListarVentaOrdenes } from './application/use-cases/venta-orden/ListarVentaOrdenes';
import { ObtenerVentaOrden } from './application/use-cases/venta-orden/ObtenerVentaOrden';
import { ConfirmarVentaOrden } from './application/use-cases/venta-orden/ConfirmarVentaOrden';
import { AnularVentaOrden } from './application/use-cases/venta-orden/AnularVentaOrden';
import { CrearVentaCotizacion } from './application/use-cases/venta-cotizacion/CrearVentaCotizacion';
import { ListarVentaCotizaciones } from './application/use-cases/venta-cotizacion/ListarVentaCotizaciones';
import { ObtenerVentaCotizacion } from './application/use-cases/venta-cotizacion/ObtenerVentaCotizacion';
import { AprobarVentaCotizacion } from './application/use-cases/venta-cotizacion/AprobarVentaCotizacion';
import { AnularVentaCotizacion } from './application/use-cases/venta-cotizacion/AnularVentaCotizacion';
import { RegistrarCompraRecepcion } from './application/use-cases/compra-recepcion/RegistrarCompraRecepcion';
import { ListarCompraRecepcionesPorOrden } from './application/use-cases/compra-recepcion/ListarCompraRecepcionesPorOrden';
import { RegistrarCompraFactura } from './application/use-cases/compra-factura/RegistrarCompraFactura';
import { ListarCompraFacturas } from './application/use-cases/compra-factura/ListarCompraFacturas';
import { ObtenerCompraFactura } from './application/use-cases/compra-factura/ObtenerCompraFactura';
import { CrearVentaSerie } from './application/use-cases/venta-factura/CrearVentaSerie';
import { ListarVentaSeries } from './application/use-cases/venta-factura/ListarVentaSeries';
import { EmitirVentaFactura } from './application/use-cases/venta-factura/EmitirVentaFactura';
import { ListarVentaFacturas } from './application/use-cases/venta-factura/ListarVentaFacturas';
import { ObtenerVentaFactura } from './application/use-cases/venta-factura/ObtenerVentaFactura';
import { AnularVentaFactura } from './application/use-cases/venta-factura/AnularVentaFactura';
import { EmitirVentaNota } from './application/use-cases/venta-nota/EmitirVentaNota';
import { ListarVentaNotasPorFactura } from './application/use-cases/venta-nota/ListarVentaNotasPorFactura';
import { TransmitirDte } from './application/use-cases/dte/TransmitirDte';
import { ListarDtePorDocumento } from './application/use-cases/dte/ListarDtePorDocumento';
import { ListarListasPrecio } from './application/use-cases/lista-precio/ListarListasPrecio';
import { ListarListaPrecioDetalles } from './application/use-cases/lista-precio/ListarListaPrecioDetalles';
import { BuscarListaPrecioDetalle } from './application/use-cases/lista-precio/BuscarListaPrecioDetalle';
import { UpsertListaPrecioDetalle } from './application/use-cases/lista-precio/UpsertListaPrecioDetalle';
import { loadConfig } from './infrastructure/config/env';
import { loadEnv } from './infrastructure/config/load-env';
import { createCrypto } from './infrastructure/crypto/crypto.factory';
import { createDatabase } from './infrastructure/persistence/client';
import { DrizzleAuditRepository } from './infrastructure/persistence/repositories/DrizzleAuditRepository';
import { DrizzleCatalogRepository } from './infrastructure/persistence/repositories/DrizzleCatalogRepository';
import { DrizzleClienteRepository } from './infrastructure/persistence/repositories/DrizzleClienteRepository';
import { DrizzleFinanzasRepository } from './infrastructure/persistence/repositories/DrizzleFinanzasRepository';
import { DrizzlePermissionRepository } from './infrastructure/persistence/repositories/DrizzlePermissionRepository';
import { DrizzleProveedorRepository } from './infrastructure/persistence/repositories/DrizzleProveedorRepository';
import { DrizzleCompraRequisicionRepository } from './infrastructure/persistence/repositories/DrizzleCompraRequisicionRepository';
import { DrizzleCompraOrdenRepository } from './infrastructure/persistence/repositories/DrizzleCompraOrdenRepository';
import { DrizzleVentaOrdenRepository } from './infrastructure/persistence/repositories/DrizzleVentaOrdenRepository';
import { DrizzleVentaCotizacionRepository } from './infrastructure/persistence/repositories/DrizzleVentaCotizacionRepository';
import { DrizzleCompraRecepcionRepository } from './infrastructure/persistence/repositories/DrizzleCompraRecepcionRepository';
import { DrizzleCompraFacturaRepository } from './infrastructure/persistence/repositories/DrizzleCompraFacturaRepository';
import { DrizzleVentaFacturaRepository } from './infrastructure/persistence/repositories/DrizzleVentaFacturaRepository';
import { DrizzleVentaNotaRepository } from './infrastructure/persistence/repositories/DrizzleVentaNotaRepository';
import { DrizzleDteTransmisionRepository } from './infrastructure/persistence/repositories/DrizzleDteTransmisionRepository';
import { NoopDteAdapter } from './infrastructure/dte/NoopDteAdapter';
import { DrizzleListaPrecioDetalleRepository } from './infrastructure/persistence/repositories/DrizzleListaPrecioDetalleRepository';
import { createFileStorage } from './infrastructure/storage/storage.factory';
import { buildServer } from './interfaces/http/server';

// Carga `.env.local` antes de validar la configuración (no-op en contenedores).
loadEnv();

/**
 * Composition Root: valida la configuración, instancia adaptadores concretos y
 * los inyecta en la capa HTTP. Único lugar que conoce implementaciones.
 */
async function main(): Promise<void> {
  const config = loadConfig();
  const { sql, db } = createDatabase(config);
  const storage = createFileStorage(config);

  const health: DatabaseHealthPort = {
    ping: async () => {
      await sql`select 1`;
    },
  };

  const clienteRepository = new DrizzleClienteRepository(db);
  const proveedorRepository = new DrizzleProveedorRepository(db, createCrypto(config));
  const compraRequisicionRepository = new DrizzleCompraRequisicionRepository(db);
  const compraOrdenRepository = new DrizzleCompraOrdenRepository(db);
  const compraRecepcionRepository = new DrizzleCompraRecepcionRepository(db);
  const compraFacturaRepository = new DrizzleCompraFacturaRepository(db);
  const ventaFacturaRepository = new DrizzleVentaFacturaRepository(db);
  const ventaNotaRepository = new DrizzleVentaNotaRepository(db);
  const dteTransmisionRepository = new DrizzleDteTransmisionRepository(db);
  const listaPrecioDetalleRepository = new DrizzleListaPrecioDetalleRepository(db);
  const ventaOrdenRepository = new DrizzleVentaOrdenRepository(db);
  const ventaCotizacionRepository = new DrizzleVentaCotizacionRepository(db);
  const finanzasRepository = new DrizzleFinanzasRepository(db);
  const catalogRepository = new DrizzleCatalogRepository(db);
  const auditRepository = new DrizzleAuditRepository(db);
  const permissionGuard = new PermissionGuard(new DrizzlePermissionRepository(db));

  const clientes = {
    crear: new CrearCliente(clienteRepository, auditRepository, permissionGuard),
    actualizar: new ActualizarCliente(clienteRepository, auditRepository, permissionGuard),
    cambiarEstado: new CambiarEstadoCliente(clienteRepository, auditRepository, permissionGuard),
    obtener: new ObtenerCliente(clienteRepository),
    listar: new ListarClientes(clienteRepository),
  };

  const proveedores = {
    crear: new CrearProveedor(proveedorRepository, auditRepository, permissionGuard),
    actualizar: new ActualizarProveedor(proveedorRepository, auditRepository, permissionGuard),
    homologarCuenta: new HomologarCuentaProveedor(
      proveedorRepository,
      auditRepository,
      permissionGuard,
    ),
    obtener: new ObtenerProveedor(proveedorRepository),
    listar: new ListarProveedores(proveedorRepository),
  };

  const compraRequisiciones = {
    crear: new CrearCompraRequisicion(compraRequisicionRepository, auditRepository, permissionGuard),
    actualizar: new ActualizarCompraRequisicion(
      compraRequisicionRepository,
      auditRepository,
      permissionGuard,
    ),
    aprobar: new AprobarCompraRequisicion(
      compraRequisicionRepository,
      auditRepository,
      permissionGuard,
    ),
    anular: new AnularCompraRequisicion(compraRequisicionRepository, auditRepository, permissionGuard),
    obtener: new ObtenerCompraRequisicion(compraRequisicionRepository),
    listar: new ListarCompraRequisiciones(compraRequisicionRepository),
  };

  const compraOrdenes = {
    crear: new CrearCompraOrden(compraOrdenRepository, proveedorRepository, auditRepository, permissionGuard),
    actualizar: new ActualizarCompraOrden(compraOrdenRepository, proveedorRepository, auditRepository, permissionGuard),
    aprobar: new AprobarCompraOrden(compraOrdenRepository, proveedorRepository, auditRepository, permissionGuard),
    anular: new AnularCompraOrden(compraOrdenRepository, auditRepository, permissionGuard),
    obtener: new ObtenerCompraOrden(compraOrdenRepository),
    listar: new ListarCompraOrdenes(compraOrdenRepository),
  };

  const finanzas = {
    evaluarMoraCxc: new EvaluarMoraCxc(finanzasRepository, clienteRepository, catalogRepository, auditRepository),
    consultarAgingCxc: new ConsultarAgingCxc(finanzasRepository),
    registrarCobroCxc: new RegistrarCobroCxc(finanzasRepository),
    consultarCxpPendientes: new ConsultarCxpPendientes(finanzasRepository),
    registrarPagoCxp: new RegistrarPagoCxp(finanzasRepository),
  };

  const catalogo = {
    listarItems: new ListarItems(catalogRepository),
    crearItem: new CrearItem(catalogRepository),
    actualizarItem: new ActualizarItem(catalogRepository),
  };

  const ventaOrdenes = {
    crear: new CrearVentaOrden(ventaOrdenRepository, clienteRepository, permissionGuard),
    listar: new ListarVentaOrdenes(ventaOrdenRepository),
    obtener: new ObtenerVentaOrden(ventaOrdenRepository),
    confirmar: new ConfirmarVentaOrden(ventaOrdenRepository, auditRepository),
    anular: new AnularVentaOrden(ventaOrdenRepository, auditRepository),
  };

  const ventaCotizaciones = {
    crear: new CrearVentaCotizacion(ventaCotizacionRepository, clienteRepository),
    listar: new ListarVentaCotizaciones(ventaCotizacionRepository),
    obtener: new ObtenerVentaCotizacion(ventaCotizacionRepository),
    aprobar: new AprobarVentaCotizacion(ventaCotizacionRepository, auditRepository),
    anular: new AnularVentaCotizacion(ventaCotizacionRepository, auditRepository),
  };

  const compraRecepciones = {
    registrar: new RegistrarCompraRecepcion(compraRecepcionRepository, compraOrdenRepository),
    listarPorOrden: new ListarCompraRecepcionesPorOrden(compraRecepcionRepository),
  };

  const compraFacturas = {
    registrar: new RegistrarCompraFactura(compraFacturaRepository),
    listar: new ListarCompraFacturas(compraFacturaRepository),
    obtener: new ObtenerCompraFactura(compraFacturaRepository),
  };

  const ventaFacturas = {
    crearSerie: new CrearVentaSerie(ventaFacturaRepository),
    listarSeries: new ListarVentaSeries(ventaFacturaRepository),
    emitir: new EmitirVentaFactura(ventaFacturaRepository),
    listar: new ListarVentaFacturas(ventaFacturaRepository),
    obtener: new ObtenerVentaFactura(ventaFacturaRepository),
    anular: new AnularVentaFactura(ventaFacturaRepository),
  };

  const ventaNotas = {
    emitir: new EmitirVentaNota(ventaNotaRepository),
    listarPorFactura: new ListarVentaNotasPorFactura(ventaNotaRepository),
  };

  const dte = new NoopDteAdapter();
  const dteCasos = {
    transmitir: new TransmitirDte(dte, dteTransmisionRepository, ventaFacturaRepository),
    listarPorDocumento: new ListarDtePorDocumento(dteTransmisionRepository),
  };

  const listasPrecio = {
    listar: new ListarListasPrecio(catalogRepository),
    listarDetalles: new ListarListaPrecioDetalles(listaPrecioDetalleRepository),
    buscarDetalle: new BuscarListaPrecioDetalle(listaPrecioDetalleRepository),
    upsertDetalle: new UpsertListaPrecioDetalle(listaPrecioDetalleRepository),
  };

  const app = buildServer({ config, health, storage, clientes, proveedores, compraRequisiciones, compraOrdenes, finanzas, catalogo, ventaOrdenes, ventaCotizaciones, compraRecepciones, compraFacturas, ventaFacturas, ventaNotas, dte: dteCasos, listasPrecio });

  let shuttingDown = false;
  const shutdown = async (signal: NodeJS.Signals): Promise<void> => {
    if (shuttingDown) return;
    shuttingDown = true;
    app.log.info({ signal }, 'cerrando servidor');
    try {
      await app.close();
      await sql.end({ timeout: 5 });
      process.exit(0);
    } catch (error) {
      app.log.error(error, 'error durante el cierre');
      process.exit(1);
    }
  };

  process.on('SIGINT', () => void shutdown('SIGINT'));
  process.on('SIGTERM', () => void shutdown('SIGTERM'));

  try {
    await app.listen({ host: '0.0.0.0', port: config.PORT });
  } catch (error) {
    app.log.error(error, 'no se pudo iniciar el servidor');
    await sql.end({ timeout: 5 });
    process.exit(1);
  }
}

main().catch((error) => {
  console.error(error);
  process.exit(1);
});
