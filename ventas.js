/* =========================================================
   ventas.js — Vender: elegir productos, cobrar en efectivo o fiar
   Al vender, el inventario baja solo.
   ========================================================= */

const Ventas = {
  carrito: [],   // [{productoId, cantidad}]
  busqueda: '',

  render() {
    const cont = document.getElementById('vista-vender');
    cont.innerHTML = `
      <div class="titulo-vista"><h2>🛒 Vender</h2></div>
      <div class="vender-grid">
        <div>
          <input type="search" id="buscar-venta" class="buscador" placeholder="🔍 Escriba el producto que va a vender..." value="${UI.esc(this.busqueda)}" autocomplete="off">
          <div id="catalogo" class="catalogo"></div>
        </div>
        <aside>
          <div class="carrito-caja">
            <h3>🧾 Cuenta actual</h3>
            <div id="carrito"></div>
          </div>
        </aside>
      </div>
      <h3 class="subtitulo">Ventas de hoy</h3>
      <div id="ventas-hoy" class="lista"></div>`;

    document.getElementById('buscar-venta').oninput = e => { this.busqueda = e.target.value; this.pintarCatalogo(); };
    document.getElementById('catalogo').onclick = e => {
      const b = e.target.closest('[data-add]');
      if (b) this.agregar(b.dataset.add);
    };
    document.getElementById('carrito').onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.dataset.id, a = b.dataset.act;
      if (a === 'mas') this.agregar(id);
      if (a === 'menos') this.quitarUno(id);
      if (a === 'quitar') { this.carrito = this.carrito.filter(l => l.productoId !== id); this.pintarCarrito(); }
      if (a === 'vaciar') { this.carrito = []; this.pintarCarrito(); }
      if (a === 'efectivo') this.registrar('efectivo');
      if (a === 'fiar') this.formFiar();
    };
    document.getElementById('ventas-hoy').onclick = e => {
      const b = e.target.closest('[data-anular]');
      if (b) this.anular(b.dataset.anular);
    };
    this.pintarCatalogo();
    this.pintarCarrito();
    this.pintarVentasHoy();
  },

  pintarCatalogo() {
    const cont = document.getElementById('catalogo');
    const q = UI.norm(this.busqueda);
    const todos = Store.data.productos;
    if (!todos.length) {
      cont.innerHTML = `<div class="vacio" style="grid-column:1/-1">Primero agregue productos en la sección <strong>Productos</strong>.</div>`;
      return;
    }
    const items = todos
      .filter(p => !q || UI.norm(p.nombre).includes(q) || UI.norm(p.categoria).includes(q))
      .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    if (!items.length) { cont.innerHTML = `<div class="vacio" style="grid-column:1/-1">No encontré ese producto.</div>`; return; }
    const mostrar = items.slice(0, 60);
    cont.innerHTML = mostrar.map(p => `
      <button class="prod-btn" data-add="${p.id}" ${p.stock <= 0 ? 'disabled' : ''}>
        <span class="nom">${UI.esc(p.nombre)}</span>
        <span class="pre">${Fmt.dinero(p.precio)}</span>
        <span class="qd">${p.stock <= 0 ? 'Agotado' : 'Quedan ' + Fmt.cantidad(p.stock)}</span>
      </button>`).join('') +
      (items.length > 60 ? `<div class="vacio" style="grid-column:1/-1">Hay más productos. Escriba el nombre para buscar.</div>` : '');
  },

  agregar(id) {
    const p = Store.data.productos.find(x => x.id === id);
    if (!p) return;
    const linea = this.carrito.find(l => l.productoId === id);
    const actual = linea ? linea.cantidad : 0;
    if (actual + 1 > p.stock) { UI.toast(`Solo quedan ${Fmt.cantidad(p.stock)} de ${p.nombre}.`, 'error'); return; }
    if (linea) linea.cantidad++;
    else this.carrito.push({ productoId: id, cantidad: 1 });
    this.pintarCarrito();
  },

  quitarUno(id) {
    const linea = this.carrito.find(l => l.productoId === id);
    if (!linea) return;
    linea.cantidad--;
    if (linea.cantidad <= 0) this.carrito = this.carrito.filter(l => l.productoId !== id);
    this.pintarCarrito();
  },

  total() {
    return this.carrito.reduce((s, l) => {
      const p = Store.data.productos.find(x => x.id === l.productoId);
      return s + (p ? p.precio * l.cantidad : 0);
    }, 0);
  },

  pintarCarrito() {
    const cont = document.getElementById('carrito');
    this.carrito = this.carrito.filter(l => Store.data.productos.some(p => p.id === l.productoId));
    if (!this.carrito.length) {
      cont.innerHTML = `<p class="vacio" style="padding:20px">Toque un producto para agregarlo a la cuenta.</p>`;
      return;
    }
    cont.innerHTML = this.carrito.map(l => {
      const p = Store.data.productos.find(x => x.id === l.productoId);
      return `
        <div class="linea">
          <div class="linea-nombre">${UI.esc(p.nombre)}<small>${Fmt.dinero(p.precio)} c/u</small></div>
          <div class="cantidad">
            <button data-act="menos" data-id="${p.id}" aria-label="Quitar uno">−</button>
            <span>${Fmt.cantidad(l.cantidad)}</span>
            <button data-act="mas" data-id="${p.id}" aria-label="Agregar uno">+</button>
          </div>
          <button class="btn-x" data-act="quitar" data-id="${p.id}" aria-label="Quitar producto">✕</button>
          <div class="linea-total" style="grid-column:1/-1">${Fmt.dinero(p.precio * l.cantidad)}</div>
        </div>`;
    }).join('') + `
      <div class="total-grande"><span>Total</span><span>${Fmt.dinero(this.total())}</span></div>
      <div class="carrito-botones">
        <button class="btn btn-sol btn-grande" data-act="efectivo">💵 Pagó (efectivo)</button>
        <button class="btn btn-prim btn-grande" data-act="fiar">📒 Fiar a un vecino</button>
        <button class="btn btn-sec btn-chico" data-act="vaciar">Vaciar cuenta</button>
      </div>`;
  },

  formFiar() {
    if (!this.carrito.length) return;
    const clientes = Store.data.clientes.slice().sort((a, b) =>
      String(a.bloque).localeCompare(String(b.bloque), 'es', { numeric: true }) ||
      String(a.apto).localeCompare(String(b.apto), 'es', { numeric: true }));
    const hayClientes = clientes.length > 0;
    const modal = UI.modal({
      titulo: '📒 Fiar esta cuenta — ' + Fmt.dinero(this.total()),
      cuerpo: `
        <label>¿A quién se le fía?
          <select name="clienteId">
            ${clientes.map(c => `<option value="${c.id}">Bloque ${UI.esc(c.bloque)} · Apto ${UI.esc(c.apto)} — ${UI.esc(c.nombre)}</option>`).join('')}
            <option value="nuevo" ${hayClientes ? '' : 'selected'}>➕ Persona nueva</option>
          </select>
        </label>
        <div class="nuevo-cliente" ${hayClientes ? 'hidden' : ''}>
          <div class="fila2">
            <label>Bloque <input name="bloque" type="text" placeholder="Ej: 5"></label>
            <label>Apartamento <input name="apto" type="text" placeholder="Ej: 302"></label>
          </div>
          <label>Nombre <input name="nombre" type="text" placeholder="Ej: María Pérez"></label>
          <label>Teléfono (opcional) <input name="telefono" type="tel" inputmode="tel"></label>
        </div>`,
      guardar: 'Fiar',
      alGuardar: m => {
        const v = UI.valores(m);
        let cliente;
        if (v.clienteId === 'nuevo') {
          if (!v.bloque || !v.apto || !v.nombre) { UI.toast('Escriba bloque, apartamento y nombre.', 'error'); return false; }
          cliente = Fiados.obtenerOCrear(v);
        } else {
          cliente = Store.data.clientes.find(c => c.id === v.clienteId);
        }
        if (!cliente) { UI.toast('Elija a quién se le fía.', 'error'); return false; }
        this.registrar('fiado', cliente);
      }
    });
    const sel = modal.el.querySelector('[name=clienteId]');
    sel.onchange = () => { modal.el.querySelector('.nuevo-cliente').hidden = sel.value !== 'nuevo'; };
  },

  registrar(tipo, cliente) {
    if (!this.carrito.length) return;
    const items = [];
    for (const l of this.carrito) {
      const p = Store.data.productos.find(x => x.id === l.productoId);
      if (!p) continue;
      if (l.cantidad > p.stock) { UI.toast(`Solo quedan ${Fmt.cantidad(p.stock)} de ${p.nombre}.`, 'error'); return; }
      items.push({ productoId: p.id, nombre: p.nombre, cantidad: l.cantidad, precio: p.precio, costo: p.costo });
    }
    if (!items.length) return;
    items.forEach(it => { Store.data.productos.find(x => x.id === it.productoId).stock -= it.cantidad; });

    const total = items.reduce((s, it) => s + it.precio * it.cantidad, 0);
    const venta = { id: Store.id(), fecha: Fmt.hoy(), hora: Fmt.hora(), items, total, tipo, clienteId: cliente ? cliente.id : '' };
    Store.data.ventas.push(venta);

    if (tipo === 'fiado' && cliente) {
      cliente.movimientos.push({
        id: Store.id(), tipo: 'fiado', monto: total, fecha: venta.fecha, ventaId: venta.id,
        nota: items.map(it => `${Fmt.cantidad(it.cantidad)}× ${it.nombre}`).join(', ')
      });
    }
    Store.guardar();
    this.carrito = [];
    UI.toast(tipo === 'fiado' ? `Fiado a ${cliente.nombre} ✓` : 'Venta registrada ✓');
    this.pintarCatalogo();
    this.pintarCarrito();
    this.pintarVentasHoy();
  },

  pintarVentasHoy() {
    const cont = document.getElementById('ventas-hoy');
    const hoy = Fmt.hoy();
    const lista = Store.data.ventas.filter(v => v.fecha === hoy).reverse();
    if (!lista.length) { cont.innerHTML = `<div class="vacio">Todavía no hay ventas hoy.</div>`; return; }
    const total = lista.reduce((s, v) => s + v.total, 0);
    cont.innerHTML = `<div class="resumen-linea">Vendido hoy: <strong>${Fmt.dinero(total)}</strong> en ${lista.length} venta${lista.length === 1 ? '' : 's'}</div>` +
      lista.map(v => {
        const c = Store.data.clientes.find(x => x.id === v.clienteId);
        const quien = v.tipo === 'fiado' ? `📒 Fiado${c ? ' a ' + UI.esc(c.nombre) + ' (' + UI.esc(Fiados.etiqueta(c)) + ')' : ''}` : '💵 Efectivo';
        return `
          <article class="tarjeta ${v.tipo === 'fiado' ? 'alerta' : 'ok'}">
            <div class="tarjeta-info">
              <h3>${Fmt.dinero(v.total)} <small style="font-weight:400;color:#55616a">· ${UI.esc(v.hora)}</small></h3>
              <p class="sub">${v.items.map(it => `${Fmt.cantidad(it.cantidad)}× ${UI.esc(it.nombre)}`).join(', ')}</p>
              <p class="sub">${quien}</p>
            </div>
            <div class="acciones"><button class="btn btn-peligro-sec btn-chico" data-anular="${v.id}">↩️ Anular</button></div>
          </article>`;
      }).join('');
  },

  anular(id) {
    const v = Store.data.ventas.find(x => x.id === id);
    if (!v) return;
    UI.confirmar({
      titulo: '¿Anular esta venta?',
      mensaje: `Se devolverán los productos al inventario${v.tipo === 'fiado' ? ' y se quitará el fiado de la cuenta' : ''}.`,
      si: 'Sí, anular',
      peligro: true,
      alConfirmar: () => {
        v.items.forEach(it => {
          const p = Store.data.productos.find(x => x.id === it.productoId);
          if (p) p.stock += it.cantidad;
        });
        Store.data.clientes.forEach(c => { c.movimientos = c.movimientos.filter(m => m.ventaId !== v.id); });
        Store.data.ventas = Store.data.ventas.filter(x => x.id !== id);
        Store.guardar();
        UI.toast('Venta anulada');
        this.pintarCatalogo();
        this.pintarVentasHoy();
      }
    });
  }
};
