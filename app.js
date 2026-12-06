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
  menuListo: false,

  ir(nombre) {
    if (!this.vistas[nombre]) nombre = 'inicio';
    this.actual = nombre;
    document.querySelectorAll('.vista').forEach(s => { s.hidden = s.id !== 'vista-' + nombre; });
    document.querySelectorAll('#menu button').forEach(b => b.classList.toggle('activo', b.dataset.vista === nombre));
    this.vistas[nombre].render();
    try { history.replaceState(null, '', '#' + nombre); } catch (e) { /* sin problema */ }
    window.scrollTo(0, 0);
  },

  refrescar() {
    if (this.actual) this.vistas[this.actual].render();
  },

  pintarEncabezado() {
    document.getElementById('nombre-tienda').textContent = Store.data.config.nombreTienda || 'Mi Tienda';
    document.title = Store.data.config.nombreTienda || 'Mi Tienda';
    document.getElementById('fecha-hoy').textContent =
      new Date().toLocaleDateString('es-CO', { weekday: 'long', day: 'numeric', month: 'long' });
  },

  /* Muestra el sistema (ya con los datos cargados) */
  arrancar() {
    document.body.classList.remove('sin-sesion');
    document.getElementById('pantalla-login').hidden = true;
    this.pintarEncabezado();
    if (!this.menuListo) {
      document.querySelectorAll('#menu button').forEach(b => { b.onclick = () => this.ir(b.dataset.vista); });
      this.menuListo = true;
    }
    this.ir((location.hash || '#inicio').slice(1));
  },

  /* Después de iniciar sesión: baja los datos de la nube y arranca */
  async entrarNube() {
    document.getElementById('pantalla-login').hidden = true;
    try {
      await Nube.cargarInicial();
    } catch (e) {
      const permiso = e && e.code === 'permission-denied';
      Login.mostrar(permiso
        ? 'La base de datos no dejó entrar. Falta publicar las reglas de Firestore (ver la guía).'
        : 'No se pudo cargar la información. Revise su internet.', true);
      return;
    }
    Nube.comenzar();
    this.arrancar();
  },

  async iniciar() {
    // Sin configurar Firebase: funciona solo en este navegador
    if (!Nube.activa()) {
      Store.cargar();
      this.arrancar();
      return;
    }
    // Con Firebase: primero hay que entrar con correo y contraseña
    if (!Nube.disponible()) {
      Login.mostrar('No hay internet o no se pudo cargar el sistema. Revise la conexión.', true);
      return;
    }
    try {
      Nube.iniciar();
      if (await Nube.sesion()) await this.entrarNube();
      else Login.mostrar();
    } catch (e) {
      Login.mostrar('No se pudo conectar. Revise su internet.', true);
    }
  }
};

document.addEventListener('DOMContentLoaded', () => App.iniciar());
