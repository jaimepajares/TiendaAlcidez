import { clearUsuarioId } from '../auth';

export type Modulo = 'clientes' | 'proveedores' | 'catalogo' | 'compras' | 'ventas' | 'cotizaciones' | 'facturacion' | 'finanzas';

interface Props {
  usuarioId: string;
  moduloActual: Modulo;
  onNavigate: (m: Modulo) => void;
  onLogout: () => void;
}

const MODULOS: { id: Modulo; label: string }[] = [
  { id: 'clientes', label: 'Clientes' },
  { id: 'proveedores', label: 'Proveedores' },
  { id: 'catalogo', label: 'Catálogo' },
  { id: 'compras', label: 'Compras' },
  { id: 'cotizaciones', label: 'Cotizaciones' },
  { id: 'ventas', label: 'Ventas' },
  { id: 'facturacion', label: 'Facturación' },
  { id: 'finanzas', label: 'Finanzas' },
];

export function Header({ usuarioId, moduloActual, onNavigate, onLogout }: Props) {
  return (
    <header className="header">
      <div className="header-brand">
        <span className="logo">TA</span>
        <div>
          <div className="brand-title">TiendaAlcidez ERP</div>
          <div className="brand-sub">Panel administrativo</div>
        </div>
      </div>
      <nav className="header-nav">
        {MODULOS.map((m) => (
          <button
            key={m.id}
            className={moduloActual === m.id ? 'nav-btn activo' : 'nav-btn'}
            onClick={() => onNavigate(m.id)}
          >
            {m.label}
          </button>
        ))}
      </nav>
      <div className="header-user">
        <span className="user-id" title={usuarioId}>Usuario: {usuarioId.slice(0, 8)}…</span>
        <button className="btn-secundario" onClick={() => { clearUsuarioId(); onLogout(); }}>
          Salir
        </button>
      </div>
    </header>
  );
}
