/* =========================================================
   app.js — Arranque y navegación entre pantallas
   ========================================================= */

const App = {
  vistas: {
    inicio: Dashboard,
    vender: Ventas,
    productos: Productos,
    fiados: Fiados,
    proveedores: Proveedores,
    respaldo: Respaldo
  },
  actual: null,

  ir(nombre) {
    if (!this.vistas[nombre]) nombre = 'inicio';
    this.actual = nombre;
    document.querySelectorAll('.vista').forEach(s => { s.hidden = s.id !== 'vista-' + nombre; });
    document.querySelectorAll('#menu button').forEach(b => b.classList.toggle('activo', b.dataset.vista === nombre));
    this.vistas[nombre].render();
    try { history.replaceState(null, '', '#' + nombre); } catch (e) { /* sin problema */ }
    window.scrollTo(0, 0);
  },

  pintarEncabezado() {
    document.getElementById('nombre-tienda').textContent = Store.data.config.nombreTienda || 'Mi Tienda';
    document.title = Store.data.config.nombreTienda || 'Mi Tienda';
    document.getElementById('fecha-hoy').textContent =
      new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  },

  iniciar() {
    Store.cargar();
    this.pintarEncabezado();
    document.querySelectorAll('#menu button').forEach(b => { b.onclick = () => this.ir(b.dataset.vista); });
    this.ir((location.hash || '#inicio').slice(1));
  }
};

document.addEventListener('DOMContentLoaded', () => App.iniciar());
