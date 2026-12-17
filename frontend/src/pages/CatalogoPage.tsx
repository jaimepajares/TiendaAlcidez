import { useEffect, useState } from 'react';
import { api, ApiError } from '../api';

interface Item {
  id: string;
  codigo: string;
  nombre: string;
  descripcion: string | null;
  activo: boolean;
}

const inicial = { codigo: '', nombre: '', descripcion: '' };

export function CatalogoPage() {
  const [items, setItems] = useState<Item[]>([]);
  const [cargando, setCargando] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [aviso, setAviso] = useState<string | null>(null);
  const [form, setForm] = useState(inicial);
  const [guardando, setGuardando] = useState(false);

  async function cargar() {
    setCargando(true); setError(null);
    try { setItems(await api<Item[]>('/catalogo/items?includeInactive=true')); }
    catch (e) { setError(e instanceof Error ? e.message : 'No se pudo cargar el catálogo'); }
    finally { setCargando(false); }
  }
  useEffect(() => { void cargar(); }, []);

  async function crear(e: React.FormEvent) {
    e.preventDefault(); setGuardando(true); setError(null); setAviso(null);
    try {
      await api<Item>('/catalogo/items', {
        method: 'POST',
        body: JSON.stringify({ codigo: form.codigo, nombre: form.nombre, descripcion: form.descripcion || undefined }),
      });
      setAviso('Ítem creado.'); setForm(inicial); await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al crear ítem'); }
    finally { setGuardando(false); }
  }

  async function toggleActivo(item: Item) {
    setError(null); setAviso(null);
    try {
      await api<Item>(`/catalogo/items/${item.id}`, { method: 'PATCH', body: JSON.stringify({ activo: !item.activo }) });
      await cargar();
    } catch (e) { setError(e instanceof ApiError ? e.message : 'Error al actualizar ítem'); }
  }

  return (
    <div className="pagina">
      <div className="pagina-header">
        <div>
          <h2>Catálogo</h2>
          <p className="muted">Ítems / productos (base para compras y ventas).</p>
        </div>
        <button className="btn-secundario" onClick={() => void cargar()}>Actualizar</button>
      </div>

      {error && <div className="alerta error">{error}</div>}
      {aviso && <div className="alerta ok">{aviso}</div>}

      <div className="grid">
        <section className="card">
          <h3>Nuevo ítem</h3>
          <form className="form" onSubmit={crear}>
            <label className="campo"><span>Código</span><input value={form.codigo} onChange={(e) => setForm((f) => ({ ...f, codigo: e.target.value }))} required /></label>
            <label className="campo"><span>Nombre</span><input value={form.nombre} onChange={(e) => setForm((f) => ({ ...f, nombre: e.target.value }))} required /></label>
            <label className="campo"><span>Descripción</span><input value={form.descripcion} onChange={(e) => setForm((f) => ({ ...f, descripcion: e.target.value }))} /></label>
            <button type="submit" className="btn-primario" disabled={guardando}>{guardando ? 'Guardando…' : 'Crear ítem'}</button>
          </form>
        </section>

        <section className="card">
          <h3>Ítems</h3>
          {cargando ? <p className="muted">Cargando…</p> : (
            <div className="tabla-wrap">
              <table className="tabla">
                <thead><tr><th>Código</th><th>Nombre</th><th>Estado</th><th>Acción</th></tr></thead>
                <tbody>
                  {items.length === 0 ? <tr><td colSpan={4} className="muted">Sin ítems.</td></tr> : items.map((it) => (
                    <tr key={it.id}>
                      <td>{it.codigo}</td>
                      <td>{it.nombre}{it.descripcion ? <div className="muted">{it.descripcion}</div> : null}</td>
                      <td><span className={`badge estado-${it.activo ? 'activo' : 'inactivo'}`}>{it.activo ? 'activo' : 'inactivo'}</span></td>
                      <td><button className="btn-secundario" onClick={() => void toggleActivo(it)}>{it.activo ? 'Desactivar' : 'Activar'}</button></td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </div>
  );
}
