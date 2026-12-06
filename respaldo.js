/* =========================================================
   respaldo.js — Copias de seguridad, exportar a Excel y ajustes
   ========================================================= */

const Respaldo = {
  render() {
    const d = Store.data;
    const ult = d.config.ultimoRespaldo;
    const cajaNube = Nube.usuario ? `
      <div class="caja" style="margin-bottom:16px;border:2px solid var(--azul)">
        <h3 style="color:var(--marino);margin-bottom:6px">☁️ Información en la nube</h3>
        <p>Conectada como <strong>${UI.esc(Nube.usuario.email || '')}</strong>. Todo se guarda solo y se ve igual desde el computador y el celular. Además se hace una copia automática cada día.</p>
        <div class="acciones">
          <button class="btn btn-sec" id="btn-copias">📅 Copias de días anteriores</button>
          <button class="btn btn-peligro-sec" id="btn-salir">🚪 Cerrar sesión</button>
        </div>
      </div>` : '';
    document.getElementById('vista-respaldo').innerHTML = `
      <div class="titulo-vista"><h2>💾 Respaldo y ajustes</h2></div>
      ${cajaNube}

      <div class="caja" style="margin-bottom:16px">
        <h3 style="color:var(--marino);margin-bottom:6px">Guardar una copia de seguridad</h3>
        <p>Baja un archivo con toda su información (productos, fiados y proveedores). Guárdelo en un lugar seguro, por ejemplo en una USB o enviado a su correo.</p>
        <p><strong>Último respaldo:</strong> ${ult ? Fmt.fecha(ult) : 'todavía no se ha hecho'}</p>
        <button class="btn btn-sol btn-grande" id="btn-respaldar">💾 Guardar respaldo ahora</button>
      </div>

      <div class="caja" style="margin-bottom:16px">
        <h3 style="color:var(--marino);margin-bottom:6px">Recuperar un respaldo</h3>
        <p>Si cambia de computador o se borró algo, elija aquí el archivo de respaldo. <strong>Reemplaza</strong> lo que hay ahora.</p>
        <input type="file" id="archivo-respaldo" accept=".json,application/json" hidden>
        <button class="btn btn-prim" id="btn-restaurar">📂 Elegir archivo de respaldo</button>
      </div>

      <div class="caja" style="margin-bottom:16px">
        <h3 style="color:var(--marino);margin-bottom:6px">Pasar a Excel</h3>
        <p>Descargue listas para abrir en Excel.</p>
        <div class="acciones">
          <button class="btn btn-sec" id="csv-productos">📦 Productos</button>
          <button class="btn btn-sec" id="csv-fiados">📒 Fiados</button>
          <button class="btn btn-sec" id="csv-proveedores">🚚 Proveedores</button>
          <button class="btn btn-sec" id="csv-ventas">🛒 Ventas</button>
        </div>
      </div>

      <div class="caja" style="margin-bottom:16px">
        <h3 style="color:var(--marino);margin-bottom:6px">Nombre de la tienda</h3>
        <label>Se muestra arriba en la pantalla
          <input id="nombre-config" type="text" value="${UI.esc(d.config.nombreTienda)}">
        </label>
        <button class="btn btn-prim" id="btn-nombre">Guardar nombre</button>
      </div>

      <div class="caja" style="border:2px solid var(--rojo-claro)">
        <h3 style="color:var(--rojo);margin-bottom:6px">Borrar todo</h3>
        <p>Elimina toda la información y deja el programa vacío. Haga un respaldo antes.</p>
        <button class="btn btn-peligro-sec" id="btn-borrar-todo">🗑️ Borrar toda la información</button>
      </div>`;

    if (Nube.usuario) {
      document.getElementById('btn-copias').onclick = () => this.copias();
      document.getElementById('btn-salir').onclick = () => {
        UI.confirmar({
          titulo: '¿Cerrar sesión?',
          mensaje: 'Para volver a entrar necesitará su correo y contraseña.',
          si: 'Sí, cerrar sesión',
          alConfirmar: async () => { await Nube.salir(); location.reload(); }
        });
      };
    }
    document.getElementById('btn-respaldar').onclick = () => this.exportar();
    const input = document.getElementById('archivo-respaldo');
    document.getElementById('btn-restaurar').onclick = () => input.click();
    input.onchange = e => this.importar(e.target.files[0]);
    document.getElementById('csv-productos').onclick = () => this.csvProductos();
    document.getElementById('csv-fiados').onclick = () => this.csvFiados();
    document.getElementById('csv-proveedores').onclick = () => this.csvProveedores();
    document.getElementById('csv-ventas').onclick = () => this.csvVentas();
    document.getElementById('btn-nombre').onclick = () => {
      const n = document.getElementById('nombre-config').value.trim();
      if (!n) { UI.toast('Escriba un nombre.', 'error'); return; }
      Store.data.config.nombreTienda = n;
      Store.guardar();
      App.pintarEncabezado();
      UI.toast('Nombre guardado ✓');
    };
    document.getElementById('btn-borrar-todo').onclick = () => this.borrarTodo();
  },

  /* Copias automáticas diarias guardadas en la nube */
  async copias() {
    let dias;
    try { dias = await Nube.listarCopias(); } catch (e) { UI.toast('No se pudieron leer las copias. Revise su internet.', 'error'); return; }
    if (!dias.length) { UI.toast('Todavía no hay copias. Se crea una cada día.'); return; }
    const m = UI.modal({
      titulo: '📅 Copias automáticas',
      sinBotones: true,
      cuerpo: `<p class="msg-grande">Elija un día para volver a cómo estaba la tienda al empezar ese día.</p>` +
        dias.map(dia => `
          <div class="hist-fila">
            <div><strong>${Fmt.fecha(dia)}</strong></div><span></span>
            <button class="btn btn-sec btn-chico" data-dia="${dia}">Recuperar</button>
          </div>`).join('')
    });
    m.el.addEventListener('click', e => {
      const b = e.target.closest('[data-dia]');
      if (!b) return;
      UI.confirmar({
        titulo: '¿Recuperar esta copia?',
        mensaje: `Se volverá a como estaba el <strong>${Fmt.fecha(b.dataset.dia)}</strong>. Lo que hizo después se perderá.`,
        si: 'Sí, recuperar',
        peligro: true,
        alConfirmar: async () => {
          try {
            const obj = await Nube.leerCopia(b.dataset.dia);
            Store.reemplazar(obj);
            m.cerrar();
            App.pintarEncabezado();
            UI.toast('Copia recuperada ✓');
            this.render();
          } catch (err) { UI.toast('No se pudo recuperar esa copia.', 'error'); }
        }
      });
    });
  },

  exportar() {
    Store.data.config.ultimoRespaldo = Fmt.hoy();
    Store.guardar();
    UI.descargar(`respaldo-tienda-${Fmt.hoy()}.json`, JSON.stringify(Store.data, null, 2), 'application/json');
    UI.toast('Respaldo guardado en sus descargas ✓');
    this.render();
  },

  importar(archivo) {
    if (!archivo) return;
    const lector = new FileReader();
    lector.onload = () => {
      let obj;
      try { obj = JSON.parse(lector.result); } catch (e) { obj = null; }
      if (!obj || !Array.isArray(obj.productos) || !Array.isArray(obj.clientes) || !Array.isArray(obj.proveedores)) {
        UI.toast('Ese archivo no es un respaldo de la tienda.', 'error');
        return;
      }
      UI.confirmar({
        titulo: '¿Recuperar este respaldo?',
        mensaje: `El archivo trae <strong>${obj.productos.length}</strong> productos, <strong>${obj.clientes.length}</strong> personas con fiados y <strong>${obj.proveedores.length}</strong> proveedores.<br><br>Esto <strong>reemplaza</strong> lo que hay ahora.`,
        si: 'Sí, recuperar',
        peligro: true,
        alConfirmar: () => {
          Store.reemplazar(obj);
          App.pintarEncabezado();
          UI.toast('Respaldo recuperado ✓');
          this.render();
        }
      });
    };
    lector.readAsText(archivo);
    document.getElementById('archivo-respaldo').value = '';
  },

  csvProductos() {
    const filas = [['Nombre', 'Categoría', 'Precio compra', 'Precio venta', 'Cantidad', 'Avisar con', 'Proveedor']];
    Store.data.productos.forEach(p => {
      const prov = Store.data.proveedores.find(x => x.id === p.proveedorId);
      filas.push([p.nombre, p.categoria, p.costo, p.precio, p.stock, p.minimo, prov ? prov.nombre : '']);
    });
    UI.descargar('productos.csv', UI.csv(filas), 'text/csv;charset=utf-8');
  },
  csvFiados() {
    const filas = [['Bloque', 'Apto', 'Nombre', 'Teléfono', 'Debe']];
    Store.data.clientes.forEach(c => filas.push([c.bloque, c.apto, c.nombre, c.telefono, Calc.saldoCliente(c)]));
    UI.descargar('fiados.csv', UI.csv(filas), 'text/csv;charset=utf-8');
  },
  csvProveedores() {
    const filas = [['Proveedor', 'Teléfono', 'Le debo']];
    Store.data.proveedores.forEach(p => filas.push([p.nombre, p.telefono, Calc.saldoProveedor(p)]));
    UI.descargar('proveedores.csv', UI.csv(filas), 'text/csv;charset=utf-8');
  },
  csvVentas() {
    const filas = [['Fecha', 'Hora', 'Tipo', 'Total', 'Detalle']];
    Store.data.ventas.forEach(v => filas.push([v.fecha, v.hora, v.tipo === 'fiado' ? 'Fiado' : 'Efectivo', v.total,
      v.items.map(i => `${i.cantidad}x ${i.nombre}`).join(', ')]));
    UI.descargar('ventas.csv', UI.csv(filas), 'text/csv;charset=utf-8');
  },

  borrarTodo() {
    UI.confirmar({
      titulo: '¿Borrar TODA la información?',
      mensaje: 'Se borrarán productos, fiados, proveedores y ventas. <strong>No se puede deshacer.</strong>',
      si: 'Sí, borrar todo',
      peligro: true,
      alConfirmar: () => {
        const nombre = Store.data.config.nombreTienda;
        Store.reemplazar(Store.vacio());
        Store.data.config.nombreTienda = nombre;
        Store.guardar();
        UI.toast('Todo fue borrado');
        this.render();
      }
    });
  }
};
