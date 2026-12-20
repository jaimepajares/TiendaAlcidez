import Fastify, { type FastifyInstance } from 'fastify';
import type { DatabaseHealthPort } from '../../application/ports/DatabaseHealthPort';
import type { FileStoragePort } from '../../application/ports/FileStoragePort';
import type { AppConfig } from '../../infrastructure/config/env';
import { registerClienteRoutes, type ClienteUseCases } from './routes/clientes';
import {
  registerCompraRequisicionRoutes,
  type CompraRequisicionUseCases,
} from './routes/compra-requisiciones';
import { registerProveedorRoutes, type ProveedorUseCases } from './routes/proveedores';
import { registerCompraOrdenRoutes, type CompraOrdenUseCases } from './routes/compra-ordenes';
import { registerFinanzasRoutes, type FinanzasUseCases } from './routes/finanzas';
import { registerCatalogoRoutes, type CatalogoUseCases } from './routes/catalogo';
import { registerVentaOrdenRoutes, type VentaOrdenUseCases } from './routes/venta-ordenes';
import { registerVentaCotizacionRoutes, type VentaCotizacionUseCases } from './routes/venta-cotizaciones';
import { registerCompraRecepcionRoutes, type CompraRecepcionUseCases } from './routes/compra-recepciones';
import { registerCompraFacturaRoutes, type CompraFacturaUseCases } from './routes/compra-facturas';
import { registerVentaFacturaRoutes, type VentaFacturaUseCases } from './routes/venta-facturas';
import { registerVentaNotaRoutes, type VentaNotaUseCases } from './routes/venta-notas';
import { registerDteRoutes, type DteUseCases } from './routes/dte';
import { registerListasPrecioRoutes, type ListasPrecioUseCases } from './routes/listas-precio';

export interface ServerDependencies {
  config: AppConfig;
  health: DatabaseHealthPort;
  storage: FileStoragePort;
  clientes?: ClienteUseCases;
  proveedores?: ProveedorUseCases;
  compraRequisiciones?: CompraRequisicionUseCases;
  compraOrdenes?: CompraOrdenUseCases;
  finanzas?: FinanzasUseCases;
  catalogo?: CatalogoUseCases;
  ventaOrdenes?: VentaOrdenUseCases;
  ventaCotizaciones?: VentaCotizacionUseCases;
  compraRecepciones?: CompraRecepcionUseCases;
  compraFacturas?: CompraFacturaUseCases;
  ventaFacturas?: VentaFacturaUseCases;
  ventaNotas?: VentaNotaUseCases;
  dte?: DteUseCases;
  listasPrecio?: ListasPrecioUseCases;
}

/**
 * Composition HTTP: registra las rutas y las dependencias ya resueltas por el
 * composition root (`src/main.ts`).
 */
export function buildServer(deps: ServerDependencies): FastifyInstance {
  const app = Fastify({ logger: { level: deps.config.LOG_LEVEL } });

  // Liveness: no toca dependencias. Es la startup probe de Cloud Run.
  app.get('/health', async () => ({ status: 'ok' }));

  // Readiness: verifica la base de datos.
  app.get('/ready', async (_request, reply) => {
    try {
      await deps.health.ping();
      return { status: 'ready' };
    } catch {
      return reply.code(503).send({ status: 'not_ready' });
    }
  });

  // Descarga de archivos para el adaptador local (`/files/:key`).
  app.get('/files/*', async (request, reply) => {
    const key = (request.params as { '*': string })['*'];
    try {
      const data = await deps.storage.get(key);
      return reply.type('application/octet-stream').send(data);
    } catch {
      return reply.code(404).send({ error: 'not_found' });
    }
  });

  if (deps.clientes) {
    registerClienteRoutes(app, deps.clientes);
  }

  if (deps.proveedores) {
    registerProveedorRoutes(app, deps.proveedores);
  }

  if (deps.compraRequisiciones) {
    registerCompraRequisicionRoutes(app, deps.compraRequisiciones);
  }

  if (deps.compraOrdenes) {
    registerCompraOrdenRoutes(app, deps.compraOrdenes);
  }

  if (deps.finanzas) {
    registerFinanzasRoutes(app, deps.finanzas);
  }

  if (deps.catalogo) {
    registerCatalogoRoutes(app, deps.catalogo);
  }

  if (deps.ventaOrdenes) {
    registerVentaOrdenRoutes(app, deps.ventaOrdenes);
  }

  if (deps.ventaCotizaciones) {
    registerVentaCotizacionRoutes(app, deps.ventaCotizaciones);
  }

  if (deps.compraRecepciones) {
    registerCompraRecepcionRoutes(app, deps.compraRecepciones);
  }

  if (deps.compraFacturas) {
    registerCompraFacturaRoutes(app, deps.compraFacturas);
  }

  if (deps.ventaFacturas) {
    registerVentaFacturaRoutes(app, deps.ventaFacturas);
  }

  if (deps.ventaNotas) {
    registerVentaNotaRoutes(app, deps.ventaNotas);
  }

  if (deps.dte) {
    registerDteRoutes(app, deps.dte);
  }

  if (deps.listasPrecio) {
    registerListasPrecioRoutes(app, deps.listasPrecio);
  }

  return app;
}
