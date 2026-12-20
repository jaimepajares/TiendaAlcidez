import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

interface Item { id: string; codigo: string; nombre: string; }
interface Cliente { id: string; tipoPersona: string; razonSocial: string | null; nombres: string | null; apellidos: string | null; }
interface VentaOrden { id: string; clienteId: string; fecha: string; estado: string; total: string; }
interface Serie { id: string; tipoDte: string; serie: string; correlativoActual: number; correlativoDesde: number; correlativoHasta: number; activa: boolean; }
interface FacturaDetalle { id: string; itemId: string; cantidad: string; precioUnitario: string; descuento: string; subtotal: string; }
interface Factura {
  id: string; clienteId: string; ordenId: string | null; serieId: string; tipoDte: string;
  numeroCorrelativo: number; numeroControl: string; fechaEmision: string; monedaCodigo: string;
  tipoPago: string; estado: string; total: string; observaciones: string | null; detalles: FacturaDetalle[];
}
interface Nota {
  id: string; tipo: string; clienteId: string; facturaId: string; serieId: string;
  numeroCorrelativo: number; numeroControl: string; fechaEmision: string; monedaCodigo: string;
  estado: string; motivo: string | null; subtotal: string; impuestoTotal: string; total: string;
}
interface TransmisionDte {
  id: string; documentoTipo: string; documentoId: string; estado: string; intentos: number;
  ultimoError: string | null; codigoGeneracion: string | null; selloRecibido: string | null; respuesta: unknown;
}

type Linea = { itemId: string; cantidad: string; precioUnitario: string; descuento: string };
const nuevaLinea = (): Linea => ({ itemId: '', cantidad: '1', precioUnitario: '0.00', descuento: '0.00' });
const hoy = () => new Date().toISOString().slice(0, 10);
const en30dias = () => { const d = new Date(); d.setDate(d.getDate() + 30); return d.toISOString().slice(0, 10); };

function nombreCliente(c: Cliente) {
  const n = c.tipoPersona === 'natural' ? `${c.nombres ?? ''} ${c.apellidos ?? ''}`.trim() : (c.razonSocial ?? '');
  return n || c.id;
}

export function FacturacionPage() {
  const [facturas, setFacturas] = useState<Factura[]>([]);
  const [series, setSeries] = useState<Serie[]>([]);
  const [clientes, setClientes] = useState<Cliente[]>([]);
  const [ordenes, setOrdenes] = useState<VentaOrden[]>([]);
  const [items, setItems] = useState<Item[]>([]);
  const [tab, setTab] = useState<'facturas' | 'series' | 'notas' | 'dte'>('facturas');
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [guardando, setGuardando] = useState(false);

  const [form, setForm] = useState({
    clienteId: '', ordenId: '', serieId: '', tipoDte: 'consumidor_final', fechaEmision: hoy(),
    monedaCodigo: 'USD', tipoPago: 'contado', fechaVencimientoCredito: en30dias(), observaciones: '',
  });
  const [lineas, setLineas] = useState<Linea[]>([nuevaLinea()]);
  const [serieForm, setSerieForm] = useState({ tipoDte: 'consumidor_final', serie: '', correlativoDesde: '1', correlativoHasta: '100', activa: true });
  const [notas, setNotas] = useState<Nota[]>([]);
  const [notaForm, setNotaForm] = useState({ facturaId: '', tipo: 'nota_credito', serieId: '', fechaEmision: hoy(), motivo: '' });
  const [notaLineas, setNotaLineas] = useState<Linea[]>([nuevaLinea()]);
  const [dteFacturaId, setDteFacturaId] = useState('');
  const [transmisiones, setTransmisiones] = useState<TransmisionDte[]>([]);

  async function cargar() {
    setCargando(true); setError(null);
    try {
      const [f, s, c, o, i] = await Promise.all([
        api<Factura[]>('/ventas/facturas'),
        api<Serie[]>('/ventas/facturas/series'),
        api<Cliente[]>('/clientes'),
        api<VentaOrden[]>('/ventas/ordenes'),
        api<Item[]>('/catalogo/items'),
      ]);
      setFacturas(f); setSeries(s); setClientes(c); setOrdenes(o); setItems(i);
      if (!form.serieId && s.length > 0) setForm((x) => ({ ...x, serieId: s[0].id, tipoDte: s[0].tipoDte }));
      if (!notaForm.facturaId && f.length > 0) setNotaForm((x) => ({ ...x, facturaId: f[0].id }));
      if (!dteFacturaId && f.length > 0) setDteFacturaId(f[0].id);
      if (!notaForm.serieId) {
        const ns = s.find((x) => x.activa && x.tipoDte === 'nota_credito');
        if (ns) setNotaForm((x) => ({ ...x, serieId: ns.id }));
      }
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar facturación'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  async function cargarNotas(facturaId: string) {
    if (!facturaId) { setNotas([]); return; }
    try { setNotas(await api<Nota[]>(`/ventas/notas?facturaId=${facturaId}`)); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar las notas'); }
  }
  useEffect(() => { void cargarNotas(notaForm.facturaId); }, [notaForm.facturaId]);

  async function cargarDte(documentoId: string) {
    if (!documentoId) { setTransmisiones([]); return; }
    try {
      setTransmisiones(await api<TransmisionDte[]>(`/dte/transmisiones?documentoTipo=venta_factura&documentoId=${documentoId}`));
    } catch (e) { setError(e instanceof Error ? e.message : 'No se pudieron cargar las transmisiones'); }
  }
  useEffect(() => { void cargarDte(dteFacturaId); }, [dteFacturaId]);

  function setLinea(i: number, k: keyof Linea, v: string) {
    setLineas((ls) => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }

  function setNotaLinea(i: number, k: keyof Linea, v: string) {
    setNotaLineas((ls) => ls.map((l, idx) => idx === i ? { ...l, [k]: v } : l));
  }

  function clientePorId(id: string) {
    const c = clientes.find((x) => x.id === id);
    return c ? nombreCliente(c) : id.slice(0, 8) + '…';
  }

  async function emitir(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      const f = await api<Factura>('/ventas/facturas', {
        method: 'POST',
        body: JSON.stringify({
          clienteId: form.clienteId,
          ordenId: form.ordenId || undefined,
          serieId: form.serieId,
          tipoDte: form.tipoDte,
          fechaEmision: form.fechaEmision,
          monedaCodigo: form.monedaCodigo || 'USD',
          tipoPago: form.tipoPago,
          observaciones: form.observaciones || undefined,
          ...(form.tipoPago === 'credito' ? { fechaVencimientoCredito: form.fechaVencimientoCredito } : {}),
          detalles: lineas.map((l) => ({ itemId: l.itemId, cantidad: l.cantidad, precioUnitario: l.precioUnitario, descuento: l.descuento || '0' })),
        }),
      });
      setAviso(`Factura ${f.numeroControl} emitida (correlativo ${f.numeroCorrelativo}, ${f.total} ${f.monedaCodigo}).${f.tipoPago === 'credito' ? ' CxC generada (RN-VEN-02).' : ''}`);
      setForm((x) => ({ ...x, clienteId: '', ordenId: '', observaciones: '' }));
      setLineas([nuevaLinea()]);
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al emitir factura'); }
    finally { setGuardando(false); }
  }

  async function anular(id: string) {
    setError(null); setAviso(null);
    try { await api(`/ventas/facturas/${id}/anular`, { method: 'POST' }); setAviso('Factura anulada.'); await cargar(); }
    catch (e) { setError(e instanceof ApiError ? e.message : 'Error al anular factura'); }
  }

  async function crearSerie(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api('/ventas/facturas/series', {
        method: 'POST',
        body: JSON.stringify({
          tipoDte: serieForm.tipoDte,
          serie: serieForm.serie,
          correlativoDesde: Number(serieForm.correlativoDesde),
          correlativoHasta: Number(serieForm.correlativoHasta),
          activa: serieForm.activa,
        }),
      });
      setAviso('Serie fiscal creada.');
      setSerieForm((s) => ({ ...s, serie: '' }));
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear serie'); }
    finally { setGuardando(false); }
  }

  async function emitirNota(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    const factura = facturas.find((f) => f.id === notaForm.facturaId);
    if (!factura) { setError('Seleccioná una factura.'); setGuardando(false); return; }
    try {
      const n = await api<Nota>('/ventas/notas', {
        method: 'POST',
        body: JSON.stringify({
          tipo: notaForm.tipo,
          clienteId: factura.clienteId,
          facturaId: factura.id,
          serieId: notaForm.serieId,
          fechaEmision: notaForm.fechaEmision,
          motivo: notaForm.motivo || undefined,
          detalles: notaLineas.map((l) => ({ itemId: l.itemId, cantidad: l.cantidad, precioUnitario: l.precioUnitario, descuento: l.descuento || '0' })),
        }),
      });
      setAviso(`${n.tipo === 'nota_credito' ? 'Nota de crédito' : 'Nota de débito'} ${n.numeroControl} emitida (${n.monedaCodigo} ${n.total}).`);
      setNotaForm((x) => ({ ...x, motivo: '' }));
      setNotaLineas([nuevaLinea()]);
      await Promise.all([cargar(), cargarNotas(factura.id)]);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al emitir nota'); }
    finally { setGuardando(false); }
  }

  async function transmitirDte() {
    if (!dteFacturaId) { setError('Seleccioná una factura.'); return; }
    setGuardando(true); setError(null); setAviso(null);
    try {
      const r = await api<TransmisionDte>('/dte/transmisiones', {
        method: 'POST',
        body: JSON.stringify({ documentoTipo: 'venta_factura', documentoId: dteFacturaId }),
      });
      setAviso(`Transmisión ${r.estado}${r.codigoGeneracion ? ` · ${r.codigoGeneracion}` : ''}${r.selloRecibido ? ` · sello ${r.selloRecibido}` : ''}${r.ultimoError ? ` · ${r.ultimoError}` : ''}.`);
      await cargarDte(dteFacturaId);
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al transmitir DTE'); }
    finally { setGuardando(false); }
  }

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div><h2>Facturación de venta</h2><p className="muted">Series fiscales, emisión con correlativo atómico, CxC a crédito (RN-VEN-02) y anulación.</p></div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>
      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}
      <div style={{ display: 'flex', gap: 8, marginBottom: 16 }}>
        <button className={tab === 'facturas' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('facturas')}>Facturas</button>
        <button className={tab === 'series' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('series')}>Series fiscales</button>
        <button className={tab === 'notas' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('notas')}>Notas</button>
        <button className={tab === 'dte' ? 'btn-primario' : 'btn-secundario'} onClick={() => setTab('dte')}>DTE</button>
      </div>

      {tab === 'facturas' ? (
        <div className="grid">
          <section className="card">
            <h3>Emitir factura</h3>
            {cargando ? <p className="muted">Cargando…</p> : (
              <form className="form" onSubmit={emitir}>
                <div className="fila">
                  <label className="campo"><span>Cliente</span>
                    <select value={form.clienteId} onChange={(e) => setForm((f) => ({ ...f, clienteId: e.target.value }))} required>
                      <option value="">Seleccionar cliente…</option>
                      {clientes.map((c) => <option key={c.id} value={c.id}>{nombreCliente(c)}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span>Orden (opcional)</span>
                    <select value={form.ordenId} onChange={(e) => setForm((f) => ({ ...f, ordenId: e.target.value }))}>
                      <option value="">Sin orden</option>
                      {ordenes.map((o) => <option key={o.id} value={o.id}>{o.fecha} · {o.id.slice(0, 8)}… · {o.total}</option>)}
                    </select>
                  </label>
                </div>
                <div className="fila">
                  <label className="campo"><span>Serie fiscal</span>
                    <select value={form.serieId} onChange={(e) => {
                      const s = series.find((x) => x.id === e.target.value);
                      setForm((f) => ({ ...f, serieId: e.target.value, tipoDte: s && (s.tipoDte === 'consumidor_final' || s.tipoDte === 'ccf') ? s.tipoDte : f.tipoDte }));
                    }} required>
                      <option value="">Seleccionar serie…</option>
                      {series.filter((s) => s.activa).map((s) => <option key={s.id} value={s.id}>{s.serie} · {s.tipoDte} · próx. {s.correlativoActual + 1}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span>Tipo DTE</span>
                    <select value={form.tipoDte} onChange={(e) => setForm((f) => ({ ...f, tipoDte: e.target.value }))} required>
                      <option value="consumidor_final">Consumidor final</option>
                      <option value="ccf">CCF</option>
                    </select>
                  </label>
                  <label className="campo"><span>Emisión</span><input type="date" value={form.fechaEmision} onChange={(e) => setForm((f) => ({ ...f, fechaEmision: e.target.value }))} required /></label>
                </div>
                <div className="fila">
                  <label className="campo"><span>Moneda</span><input value={form.monedaCodigo} onChange={(e) => setForm((f) => ({ ...f, monedaCodigo: e.target.value.toUpperCase() }))} maxLength={3} /></label>
                  <label className="campo"><span>Pago</span>
                    <select value={form.tipoPago} onChange={(e) => setForm((f) => ({ ...f, tipoPago: e.target.value }))}>
                      <option value="contado">Contado</option>
                      <option value="credito">Crédito</option>
                    </select>
                  </label>
                  {form.tipoPago === 'credito' && <label className="campo"><span>Vence CxC</span><input type="date" value={form.fechaVencimientoCredito} onChange={(e) => setForm((f) => ({ ...f, fechaVencimientoCredito: e.target.value }))} required /></label>}
                </div>
                <label className="campo"><span>Observaciones</span><input value={form.observaciones} onChange={(e) => setForm((f) => ({ ...f, observaciones: e.target.value }))} /></label>
                <div className="campo">
                  <span>Detalle</span>
                  {lineas.map((l, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                      <select value={l.itemId} onChange={(e) => setLinea(i, 'itemId', e.target.value)} required>
                        <option value="">Ítem…</option>
                        {items.map((it) => <option key={it.id} value={it.id}>{it.codigo} — {it.nombre}</option>)}
                      </select>
                      <input placeholder="Cant." value={l.cantidad} onChange={(e) => setLinea(i, 'cantidad', e.target.value)} required />
                      <input placeholder="Precio" value={l.precioUnitario} onChange={(e) => setLinea(i, 'precioUnitario', e.target.value)} required />
                      <input placeholder="Desc." value={l.descuento} onChange={(e) => setLinea(i, 'descuento', e.target.value)} />
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => [...ls, nuevaLinea()])}>+ Línea</button>
                    {lineas.length > 1 && <button type="button" className="btn-secundario" onClick={() => setLineas((ls) => ls.slice(0, -1))}>Quitar</button>}
                  </div>
                </div>
                <button type="submit" className="btn-primario" disabled={guardando || series.length === 0}>{guardando ? 'Guardando…' : 'Emitir factura'}</button>
                {series.length === 0 && <p className="muted">Creá una serie fiscal antes de emitir.</p>}
              </form>
            )}
          </section>

          <section className="card">
            <h3>Facturas emitidas</h3>
            {cargando ? <p className="muted">Cargando…</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Control</th><th>Fecha</th><th>Cliente</th><th>Tipo</th><th>Pago</th><th>Estado</th><th>Total</th><th></th></tr></thead>
                  <tbody>
                    {facturas.length === 0 ? <tr><td colSpan={8} className="muted">Sin facturas.</td></tr> : facturas.map((f) => (
                      <tr key={f.id}>
                        <td>{f.numeroControl}</td>
                        <td>{f.fechaEmision}</td>
                        <td className="muted">{clientePorId(f.clienteId)}</td>
                        <td>{f.tipoDte}</td>
                        <td>{f.tipoPago}</td>
                        <td><span className={`badge estado-${f.estado === 'emitida' ? 'activo' : 'bloqueado'}`}>{f.estado}</span></td>
                        <td>{f.monedaCodigo} {f.total}</td>
                        <td>{f.estado === 'emitida' && <button className="btn-secundario" onClick={() => void anular(f.id)}>Anular</button>}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : tab === 'series' ? (
        <div className="grid">
          <section className="card">
            <h3>Nueva serie fiscal</h3>
            <form className="form" onSubmit={crearSerie}>
              <div className="fila">
                <label className="campo"><span>Tipo DTE</span>
                  <select value={serieForm.tipoDte} onChange={(e) => setSerieForm((s) => ({ ...s, tipoDte: e.target.value }))}>
                    <option value="consumidor_final">Consumidor final</option>
                    <option value="ccf">CCF</option>
                    <option value="nota_credito">Nota de crédito</option>
                    <option value="nota_debito">Nota de débito</option>
                  </select>
                </label>
                <label className="campo"><span>Serie</span><input value={serieForm.serie} onChange={(e) => setSerieForm((s) => ({ ...s, serie: e.target.value }))} maxLength={20} required /></label>
              </div>
              <div className="fila">
                <label className="campo"><span>Desde</span><input type="number" min={1} value={serieForm.correlativoDesde} onChange={(e) => setSerieForm((s) => ({ ...s, correlativoDesde: e.target.value }))} required /></label>
                <label className="campo"><span>Hasta</span><input type="number" min={1} value={serieForm.correlativoHasta} onChange={(e) => setSerieForm((s) => ({ ...s, correlativoHasta: e.target.value }))} required /></label>
                <label className="campo"><span>Activa</span>
                  <select value={String(serieForm.activa)} onChange={(e) => setSerieForm((s) => ({ ...s, activa: e.target.value === 'true' }))}>
                    <option value="true">Sí</option><option value="false">No</option>
                  </select>
                </label>
              </div>
              <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear serie'}</button>
            </form>
          </section>

          <section className="card">
            <h3>Series registradas</h3>
            {series.length === 0 ? <p className="muted">Sin series.</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Serie</th><th>Tipo</th><th>Actual</th><th>Rango</th><th>Estado</th></tr></thead>
                  <tbody>
                    {series.map((s) => (
                      <tr key={s.id}>
                        <td>{s.serie}</td><td>{s.tipoDte}</td><td>{s.correlativoActual}</td>
                        <td>{s.correlativoDesde} – {s.correlativoHasta}</td>
                        <td><span className={`badge estado-${s.activa ? 'activo' : 'bloqueado'}`}>{s.activa ? 'activa' : 'inactiva'}</span></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : tab === 'notas' ? (
        <div className="grid">
          <section className="card">
            <h3>Emitir nota de crédito/débito</h3>
            {cargando ? <p className="muted">Cargando…</p> : (
              <form className="form" onSubmit={emitirNota}>
                <div className="fila">
                  <label className="campo"><span>Factura</span>
                    <select value={notaForm.facturaId} onChange={(e) => setNotaForm((x) => ({ ...x, facturaId: e.target.value }))} required>
                      <option value="">Seleccionar factura…</option>
                      {facturas.map((f) => <option key={f.id} value={f.id}>{f.numeroControl} · {clientePorId(f.clienteId)} · {f.monedaCodigo} {f.total}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span>Tipo de nota</span>
                    <select value={notaForm.tipo} onChange={(e) => {
                      const tipo = e.target.value;
                      const s = series.find((x) => x.activa && x.tipoDte === tipo);
                      setNotaForm((x) => ({ ...x, tipo, serieId: s?.id ?? '' }));
                    }} required>
                      <option value="nota_credito">Nota de crédito</option>
                      <option value="nota_debito">Nota de débito</option>
                    </select>
                  </label>
                </div>
                <div className="fila">
                  <label className="campo"><span>Serie fiscal</span>
                    <select value={notaForm.serieId} onChange={(e) => setNotaForm((x) => ({ ...x, serieId: e.target.value }))} required>
                      <option value="">Seleccionar serie…</option>
                      {series.filter((s) => s.activa && s.tipoDte === notaForm.tipo).map((s) => <option key={s.id} value={s.id}>{s.serie} · próx. {s.correlativoActual + 1}</option>)}
                    </select>
                  </label>
                  <label className="campo"><span>Emisión</span><input type="date" value={notaForm.fechaEmision} onChange={(e) => setNotaForm((x) => ({ ...x, fechaEmision: e.target.value }))} required /></label>
                </div>
                <label className="campo"><span>Motivo</span><input value={notaForm.motivo} onChange={(e) => setNotaForm((x) => ({ ...x, motivo: e.target.value }))} /></label>
                <div className="campo">
                  <span>Detalle</span>
                  {notaLineas.map((l, i) => (
                    <div key={i} style={{ display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 1fr', gap: 8, marginBottom: 8 }}>
                      <select value={l.itemId} onChange={(e) => setNotaLinea(i, 'itemId', e.target.value)} required>
                        <option value="">Ítem…</option>
                        {items.map((it) => <option key={it.id} value={it.id}>{it.codigo} — {it.nombre}</option>)}
                      </select>
                      <input placeholder="Cant." value={l.cantidad} onChange={(e) => setNotaLinea(i, 'cantidad', e.target.value)} required />
                      <input placeholder="Precio" value={l.precioUnitario} onChange={(e) => setNotaLinea(i, 'precioUnitario', e.target.value)} required />
                      <input placeholder="Desc." value={l.descuento} onChange={(e) => setNotaLinea(i, 'descuento', e.target.value)} />
                    </div>
                  ))}
                  <div style={{ display: 'flex', gap: 8 }}>
                    <button type="button" className="btn-secundario" onClick={() => setNotaLineas((ls) => [...ls, nuevaLinea()])}>+ Línea</button>
                    {notaLineas.length > 1 && <button type="button" className="btn-secundario" onClick={() => setNotaLineas((ls) => ls.slice(0, -1))}>Quitar</button>}
                  </div>
                </div>
                <button type="submit" className="btn-primario" disabled={guardando || !notaForm.facturaId || !notaForm.serieId}>{guardando ? 'Guardando…' : 'Emitir nota'}</button>
              </form>
            )}
          </section>

          <section className="card">
            <h3>Notas de la factura</h3>
            {notas.length === 0 ? <p className="muted">Sin notas para esta factura.</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Control</th><th>Tipo</th><th>Fecha</th><th>Motivo</th><th>Total</th></tr></thead>
                  <tbody>
                    {notas.map((n) => (
                      <tr key={n.id}>
                        <td>{n.numeroControl}</td><td>{n.tipo}</td><td>{n.fechaEmision}</td>
                        <td className="muted">{n.motivo ?? '—'}</td><td>{n.monedaCodigo} {n.total}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      ) : (
        <div className="grid">
          <section className="card">
            <h3>Transmisión DTE</h3>
            <p className="muted">El adaptador configurado es <strong>noop</strong>: registra la transmisión en contingencia sin enviar a Hacienda.</p>
            <form className="form" onSubmit={(e) => { e.preventDefault(); void transmitirDte(); }}>
              <label className="campo"><span>Factura</span>
                <select value={dteFacturaId} onChange={(e) => setDteFacturaId(e.target.value)} required>
                  <option value="">Seleccionar factura…</option>
                  {facturas.map((f) => <option key={f.id} value={f.id}>{f.numeroControl} · {clientePorId(f.clienteId)} · {f.monedaCodigo} {f.total}</option>)}
                </select>
              </label>
              <button type="submit" className="btn-primario" disabled={guardando || !dteFacturaId}>{guardando ? 'Transmitiendo…' : 'Transmitir DTE'}</button>
            </form>
          </section>

          <section className="card">
            <h3>Historial de transmisiones</h3>
            {transmisiones.length === 0 ? <p className="muted">Sin transmisiones para esta factura.</p> : (
              <div className="tabla-wrap">
                <table className="tabla">
                  <thead><tr><th>Fecha registro</th><th>Estado</th><th>Intentos</th><th>Generación</th><th>Sello</th><th>Detalle</th></tr></thead>
                  <tbody>
                    {transmisiones.map((t) => (
                      <tr key={t.id}>
                        <td className="muted">{t.id.slice(0, 8)}…</td>
                        <td><span className={`badge estado-${t.estado === 'aceptado' ? 'activo' : t.estado === 'rechazado' ? 'bloqueado' : 'suspendido'}`}>{t.estado}</span></td>
                        <td>{t.intentos}</td>
                        <td>{t.codigoGeneracion ?? '—'}</td>
                        <td>{t.selloRecibido ?? '—'}</td>
                        <td className="muted">{t.ultimoError ?? '—'}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
