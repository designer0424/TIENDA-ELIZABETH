/* =========================================================
   productos.js — Inventario: ver, agregar, editar, eliminar y ajustar stock
   ========================================================= */

const Productos = {
  busqueda: '',
  soloBajo: false,

  render() {
    const cont = document.getElementById('vista-productos');
    cont.innerHTML = `
      <div class="titulo-vista">
        <h2>📦 Productos e inventario</h2>
        <button class="btn btn-sol" id="btn-nuevo-producto">➕ Agregar producto</button>
      </div>
      <div class="barra-herramientas">
        <input type="search" id="buscar-producto" class="buscador" placeholder="🔍 Buscar producto..." value="${UI.esc(this.busqueda)}" autocomplete="off">
        <label class="chip-check"><input type="checkbox" id="solo-bajo" ${this.soloBajo ? 'checked' : ''}> Solo los que se están acabando</label>
      </div>
      <div id="resumen-productos" class="resumen-linea"></div>
      <div id="lista-productos" class="lista"></div>`;

    document.getElementById('btn-nuevo-producto').onclick = () => this.abrirForm();
    document.getElementById('buscar-producto').oninput = e => { this.busqueda = e.target.value; this.pintar(); };
    document.getElementById('solo-bajo').onchange = e => { this.soloBajo = e.target.checked; this.pintar(); };
    document.getElementById('lista-productos').onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.dataset.id;
      if (b.dataset.act === 'stock') this.ajustarStock(id);
      if (b.dataset.act === 'editar') this.abrirForm(id);
      if (b.dataset.act === 'eliminar') this.eliminar(id);
    };
    this.pintar();
  },

  pintar() {
    const todos = Store.data.productos;
    const cont = document.getElementById('lista-productos');
    const q = UI.norm(this.busqueda);

    let items = todos.filter(p => {
      const okQ = !q || UI.norm(p.nombre).includes(q) || UI.norm(p.categoria).includes(q);
      const okB = !this.soloBajo || Calc.estadoStock(p) !== 'ok';
      return okQ && okB;
    }).sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));

    const valor = todos.reduce((s, p) => s + p.costo * p.stock, 0);
    document.getElementById('resumen-productos').innerHTML =
      `${todos.length} producto${todos.length === 1 ? '' : 's'} · Valor de la mercancía (a precio de compra): <strong>${Fmt.dinero(valor)}</strong>`;

    if (!todos.length) {
      cont.innerHTML = `<div class="vacio">Todavía no hay productos.<br>Empiece agregando el primero.<br>
        <button class="btn btn-sol btn-grande" id="btn-primer-producto">➕ Agregar producto</button></div>`;
      document.getElementById('btn-primer-producto').onclick = () => this.abrirForm();
      return;
    }
    if (!items.length) {
      cont.innerHTML = `<div class="vacio">No encontré ningún producto con eso.</div>`;
      return;
    }

    cont.innerHTML = items.map(p => {
      const est = Calc.estadoStock(p);
      const lbl = est === 'agotado' ? 'Agotado' : est === 'bajo' ? 'Quedan pocos' : 'Hay suficiente';
      const prov = Store.data.proveedores.find(x => x.id === p.proveedorId);
      const sub = [p.categoria, prov ? 'Proveedor: ' + prov.nombre : ''].filter(Boolean).join(' · ');
      return `
        <article class="tarjeta ${est === 'ok' ? '' : est === 'bajo' ? 'alerta' : 'peligro'}">
          <div class="tarjeta-info">
            <h3>${UI.esc(p.nombre)}</h3>
            ${sub ? `<p class="sub">${UI.esc(sub)}</p>` : ''}
            <p class="precios">Compra: ${Fmt.dinero(p.costo)} · Venta: <strong>${Fmt.dinero(p.precio)}</strong></p>
          </div>
          <div class="caja-numero ${est}"><span class="num">${Fmt.cantidad(p.stock)}</span><span class="lbl">${lbl}</span></div>
          <div class="acciones">
            <button class="btn btn-prim btn-chico" data-act="stock" data-id="${p.id}">📥 Stock</button>
            <button class="btn btn-sec btn-chico" data-act="editar" data-id="${p.id}">✏️ Editar</button>
            <button class="btn btn-peligro-sec btn-chico" data-act="eliminar" data-id="${p.id}">🗑️ Eliminar</button>
          </div>
        </article>`;
    }).join('');
  },

  abrirForm(id) {
    const p = id ? Store.data.productos.find(x => x.id === id) : null;
    const provs = Store.data.proveedores.slice().sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
    const cats = [...new Set(Store.data.productos.map(x => x.categoria).filter(Boolean))];

    UI.modal({
      titulo: p ? 'Editar producto' : 'Agregar producto',
      cuerpo: `
        <label>Nombre del producto
          <input name="nombre" type="text" placeholder="Ej: Arroz Diana 500 g" value="${UI.esc(p ? p.nombre : '')}">
        </label>
        <label>Categoría (opcional)
          <input name="categoria" type="text" list="lista-cats" placeholder="Ej: Granos, Aseo, Bebidas" value="${UI.esc(p ? p.categoria : '')}">
          <datalist id="lista-cats">${cats.map(c => `<option value="${UI.esc(c)}">`).join('')}</datalist>
        </label>
        <div class="fila2">
          <label>Precio de compra
            <input name="costo" type="number" min="0" step="any" inputmode="decimal" placeholder="Lo que a mí me cuesta" value="${p ? p.costo : ''}">
          </label>
          <label>Precio de venta
            <input name="precio" type="number" min="0" step="any" inputmode="decimal" placeholder="Lo que cobro" value="${p ? p.precio : ''}">
          </label>
        </div>
        <div class="fila2">
          <label>Cantidad que hay
            <input name="stock" type="number" min="0" step="any" inputmode="decimal" value="${p ? p.stock : '0'}">
          </label>
          <label>Avisarme cuando queden
            <input name="minimo" type="number" min="0" step="any" inputmode="decimal" value="${p ? p.minimo : '3'}">
            <small>o menos unidades</small>
          </label>
        </div>
        <label>Proveedor (opcional)
          <select name="proveedorId">
            <option value="">— Ninguno —</option>
            ${provs.map(v => `<option value="${v.id}" ${p && p.proveedorId === v.id ? 'selected' : ''}>${UI.esc(v.nombre)}</option>`).join('')}
          </select>
        </label>`,
      alGuardar: m => {
        const v = UI.valores(m);
        const costo = Number(v.costo || 0), precio = Number(v.precio), stock = Number(v.stock || 0), minimo = Number(v.minimo || 0);
        if (!v.nombre) { UI.toast('Falta escribir el nombre del producto.', 'error'); return false; }
        if (v.precio === '' || isNaN(precio) || precio < 0) { UI.toast('Falta el precio de venta.', 'error'); return false; }
        if (isNaN(costo) || costo < 0 || isNaN(stock) || stock < 0 || isNaN(minimo) || minimo < 0) {
          UI.toast('Revise los números: no pueden ser negativos.', 'error'); return false;
        }
        const datos = { nombre: v.nombre, categoria: v.categoria, costo, precio, stock, minimo, proveedorId: v.proveedorId };
        if (p) Object.assign(p, datos);
        else Store.data.productos.push(Object.assign({ id: Store.id(), creado: Fmt.hoy() }, datos));
        Store.guardar();
        UI.toast(p ? 'Producto actualizado ✓' : 'Producto agregado ✓');
        this.pintar();
      }
    });
  },

  ajustarStock(id) {
    const p = Store.data.productos.find(x => x.id === id);
    if (!p) return;
    UI.modal({
      titulo: 'Stock de ' + p.nombre,
      cuerpo: `
        <p class="msg-grande">Ahora hay <strong>${Fmt.cantidad(p.stock)}</strong> en la tienda.</p>
        <label>¿Qué pasó?
          <select name="tipo">
            <option value="sumar">📥 Llegó mercancía (sumar)</option>
            <option value="restar">📤 Salió o se dañó (restar)</option>
            <option value="fijar">✏️ Corregir la cantidad exacta</option>
          </select>
        </label>
        <label>Cantidad
          <input name="cantidad" type="number" min="0" step="any" inputmode="decimal" placeholder="Ej: 12">
        </label>`,
      alGuardar: m => {
        const v = UI.valores(m);
        const c = Number(v.cantidad);
        if (v.cantidad === '' || isNaN(c) || c < 0) { UI.toast('Escriba la cantidad.', 'error'); return false; }
        let nuevo = p.stock;
        if (v.tipo === 'sumar') nuevo = p.stock + c;
        if (v.tipo === 'restar') nuevo = p.stock - c;
        if (v.tipo === 'fijar') nuevo = c;
        if (nuevo < 0) { UI.toast('No puede quedar en negativo. Hay ' + Fmt.cantidad(p.stock) + '.', 'error'); return false; }
        p.stock = nuevo;
        Store.guardar();
        UI.toast('Stock actualizado: ahora hay ' + Fmt.cantidad(nuevo) + ' ✓');
        this.pintar();
      }
    });
  },

  eliminar(id) {
    const p = Store.data.productos.find(x => x.id === id);
    if (!p) return;
    UI.confirmar({
      titulo: '¿Eliminar producto?',
      mensaje: `Se va a eliminar <strong>${UI.esc(p.nombre)}</strong>. Esto no se puede deshacer.`,
      si: 'Sí, eliminar',
      peligro: true,
      alConfirmar: () => {
        Store.data.productos = Store.data.productos.filter(x => x.id !== id);
        Store.guardar();
        UI.toast('Producto eliminado');
        this.pintar();
      }
    });
  }
};
