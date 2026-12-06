/* =========================================================
   store.js — Base de datos de la tienda
   Todo se guarda en el navegador (localStorage) de este computador.
   ========================================================= */

const DB_KEY = 'tienda_db_v1';

const Store = {
  data: null,

  vacio() {
    return {
      config: { nombreTienda: 'Mi Tienda', ultimoRespaldo: null },
      productos: [],    // {id, nombre, categoria, costo, precio, stock, minimo, proveedorId}
      proveedores: [],  // {id, nombre, telefono, nota, movimientos:[{id,tipo:'compra'|'pago',monto,fecha,nota}]}
      clientes: [],     // {id, bloque, apto, nombre, telefono, movimientos:[{id,tipo:'fiado'|'abono',monto,fecha,nota,ventaId?}]}
      ventas: []        // {id, fecha, hora, items:[{productoId,nombre,cantidad,precio,costo}], total, tipo, clienteId}
    };
  },

  cargar() {
    const base = this.vacio();
    try {
      const raw = localStorage.getItem(DB_KEY);
      if (raw) {
        const guardado = JSON.parse(raw);
        Object.keys(base).forEach(k => { if (guardado[k] !== undefined) base[k] = guardado[k]; });
        base.config = Object.assign(this.vacio().config, guardado.config || {});
      }
    } catch (e) { /* si algo falla, se empieza vacío */ }
    this.data = base;
  },

  guardar() {
    try {
      localStorage.setItem(DB_KEY, JSON.stringify(this.data));
    } catch (e) {
      UI.toast('No se pudo guardar. Haga un respaldo y avise.', 'error');
    }
  },

  id() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
  },

  reemplazar(obj) {
    const base = this.vacio();
    Object.keys(base).forEach(k => { if (obj[k] !== undefined) base[k] = obj[k]; });
    base.config = Object.assign(this.vacio().config, obj.config || {});
    this.data = base;
    this.guardar();
  }
};

/* ---------- Formatos ---------- */
const Fmt = {
  dinero(n) {
    return '$ ' + Math.round(Number(n) || 0).toLocaleString('es-CO');
  },
  cantidad(n) {
    return (Number(n) || 0).toLocaleString('es-CO', { maximumFractionDigits: 2 });
  },
  hoy() {
    const d = new Date();
    const mm = String(d.getMonth() + 1).padStart(2, '0');
    const dd = String(d.getDate()).padStart(2, '0');
    return `${d.getFullYear()}-${mm}-${dd}`;
  },
  hora() {
    const d = new Date();
    return String(d.getHours()).padStart(2, '0') + ':' + String(d.getMinutes()).padStart(2, '0');
  },
  fecha(iso) {
    if (!iso) return '';
    const [y, m, d] = iso.split('-').map(Number);
    return new Date(y, m - 1, d).toLocaleDateString('es-CO', { day: 'numeric', month: 'short', year: 'numeric' });
  },
  diasDesde(iso) {
    if (!iso) return Infinity;
    const [y, m, d] = iso.split('-').map(Number);
    return Math.floor((Date.now() - new Date(y, m - 1, d).getTime()) / 86400000);
  },
  telWhatsapp(tel) {
    const d = String(tel || '').replace(/\D/g, '');
    return d.length === 10 ? '57' + d : d;
  }
};

/* ---------- Cálculos de saldos ---------- */
const Calc = {
  saldoProveedor(p) {
    return (p.movimientos || []).reduce((s, m) => s + (m.tipo === 'compra' ? m.monto : -m.monto), 0);
  },
  saldoCliente(c) {
    return (c.movimientos || []).reduce((s, m) => s + (m.tipo === 'fiado' ? m.monto : -m.monto), 0);
  },
  estadoStock(p) {
    if (p.stock <= 0) return 'agotado';
    if (p.stock <= (p.minimo || 0)) return 'bajo';
    return 'ok';
  }
};
