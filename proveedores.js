/* =========================================================
   proveedores.js — Contaduría de proveedores
   "Compra" = mercancía que me dieron (le debo). "Pago" = plata que le di.
   ========================================================= */

const Proveedores = {
  busqueda: '',

  render() {
    const cont = document.getElementById('vista-proveedores');
    cont.innerHTML = `
      <div class="titulo-vista">
        <h2>🚚 Proveedores</h2>
        <button class="btn btn-sol" id="btn-nuevo-prov">➕ Agregar proveedor</button>
      </div>
      <div class="barra-herramientas">
        <input type="search" id="buscar-prov" class="buscador" placeholder="🔍 Buscar proveedor..." value="${UI.esc(this.busqueda)}" autocomplete="off">
      </div>
      <div id="resumen-prov" class="resumen-linea"></div>
      <div id="lista-prov" class="lista"></div>`;

    document.getElementById('btn-nuevo-prov').onclick = () => this.abrirForm();
    document.getElementById('buscar-prov').oninput = e => { this.busqueda = e.target.value; this.pintar(); };
    document.getElementById('lista-prov').onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.dataset.id, a = b.dataset.act;
      if (a === 'compra') this.formMovimiento(id, 'compra');
      if (a === 'pago') this.formMovimiento(id, 'pago');
      if (a === 'historial') this.verHistorial(id);
      if (a === 'editar') this.abrirForm(id);
      if (a === 'eliminar') this.eliminar(id);
    };
    this.pintar();
  },

  pintar() {
    const todos = Store.data.proveedores;
    const cont = document.getElementById('lista-prov');
    const q = UI.norm(this.busqueda);
    const items = todos
      .filter(p => !q || UI.norm(p.nombre).includes(q))
      .sort((a, b) => Calc.saldoProveedor(b) - Calc.saldoProveedor(a) || a.nombre.localeCompare(b.nombre, 'es'));

    const debo = todos.reduce((s, p) => s + Math.max(0, Calc.saldoProveedor(p)), 0);
    document.getElementById('resumen-prov').innerHTML =
      `Total que debo a proveedores: <strong style="color:var(--rojo)">${Fmt.dinero(debo)}</strong>`;

    if (!todos.length) {
      cont.innerHTML = `<div class="vacio">Todavía no hay proveedores.<br>Agregue el primero para llevar sus cuentas.<br>
        <button class="btn btn-sol btn-grande" id="btn-primer-prov">➕ Agregar proveedor</button></div>`;
      document.getElementById('btn-primer-prov').onclick = () => this.abrirForm();
      return;
    }
    if (!items.length) { cont.innerHTML = `<div class="vacio">No encontré ningún proveedor con eso.</div>`; return; }

    cont.innerHTML = items.map(p => {
      const s = Calc.saldoProveedor(p);
      const clase = s > 0.5 ? 'deuda' : s < -0.5 ? 'neutro' : 'ok';
      const etiqueta = s > 0.5 ? 'Le debo' : s < -0.5 ? 'A mi favor' : 'Al día ✓';
      const valor = Math.abs(s) > 0.5 ? Fmt.dinero(Math.abs(s)) : '$ 0';
      return `
        <article class="tarjeta ${s > 0.5 ? 'peligro' : 'ok'}">
          <div class="tarjeta-info">
            <h3>${UI.esc(p.nombre)}</h3>
            ${p.telefono ? `<p class="sub">📞 ${UI.esc(p.telefono)}</p>` : ''}
            ${p.nota ? `<p class="sub">${UI.esc(p.nota)}</p>` : ''}
          </div>
          <div class="caja-numero ${clase}"><span class="num">${valor}</span><span class="lbl">${etiqueta}</span></div>
          <div class="acciones">
            <button class="btn btn-prim btn-chico" data-act="compra" data-id="${p.id}">🧾 Anotar compra</button>
            <button class="btn btn-sol btn-chico" data-act="pago" data-id="${p.id}">💵 Anotar pago</button>
            <button class="btn btn-sec btn-chico" data-act="historial" data-id="${p.id}">📋 Historial</button>
            <button class="btn btn-sec btn-chico" data-act="editar" data-id="${p.id}">✏️</button>
            <button class="btn btn-peligro-sec btn-chico" data-act="eliminar" data-id="${p.id}">🗑️</button>
          </div>
        </article>`;
    }).join('');
  },

  abrirForm(id) {
    const p = id ? Store.data.proveedores.find(x => x.id === id) : null;
    UI.modal({
      titulo: p ? 'Editar proveedor' : 'Agregar proveedor',
      cuerpo: `
        <label>Nombre del proveedor o empresa
          <input name="nombre" type="text" placeholder="Ej: Don Carlos - Lácteos" value="${UI.esc(p ? p.nombre : '')}">
        </label>
        <label>Teléfono (opcional)
          <input name="telefono" type="tel" inputmode="tel" value="${UI.esc(p ? p.telefono : '')}">
        </label>
        <label>Nota (opcional)
          <input name="nota" type="text" placeholder="Ej: Pasa los martes" value="${UI.esc(p ? p.nota : '')}">
        </label>`,
      alGuardar: m => {
        const v = UI.valores(m);
        if (!v.nombre) { UI.toast('Falta el nombre del proveedor.', 'error'); return false; }
        if (p) Object.assign(p, { nombre: v.nombre, telefono: v.telefono, nota: v.nota });
        else Store.data.proveedores.push({ id: Store.id(), nombre: v.nombre, telefono: v.telefono, nota: v.nota, movimientos: [] });
        Store.guardar();
        UI.toast(p ? 'Proveedor actualizado ✓' : 'Proveedor agregado ✓');
        this.pintar();
      }
    });
  },

  formMovimiento(id, tipo) {
    const p = Store.data.proveedores.find(x => x.id === id);
    if (!p) return;
    const esCompra = tipo === 'compra';
    const saldo = Calc.saldoProveedor(p);
    UI.modal({
      titulo: (esCompra ? '🧾 Anotar compra — ' : '💵 Anotar pago — ') + p.nombre,
      cuerpo: `
        <p class="msg-grande">${esCompra
          ? 'Mercancía que me entregó y que <strong>le debo</strong>.'
          : 'Plata que <strong>le pagué</strong> al proveedor.'}
          ${saldo > 0.5 ? `<br>Ahora le debo <strong>${Fmt.dinero(saldo)}</strong>.` : ''}</p>
        <label>${esCompra ? 'Valor de la factura o compra' : 'Valor que le pagué'}
          <input name="monto" type="number" min="0" step="any" inputmode="decimal" placeholder="Ej: 150000">
        </label>
        ${!esCompra && saldo > 0.5 ? `<button class="btn btn-sec btn-chico" type="button" data-todo style="margin:-6px 0 14px">Pagué todo (${Fmt.dinero(saldo)})</button>` : ''}
        <label>Fecha
          <input name="fecha" type="date" value="${Fmt.hoy()}">
        </label>
        <label>Nota (opcional)
          <input name="nota" type="text" placeholder="${esCompra ? 'Ej: Factura 1234, lácteos' : 'Ej: Pagué en efectivo'}">
        </label>`,
      guardar: 'Guardar',
      alGuardar: m => {
        const v = UI.valores(m);
        const monto = Number(v.monto);
        if (v.monto === '' || isNaN(monto) || monto <= 0) { UI.toast('Escriba un valor mayor a cero.', 'error'); return false; }
        if (!v.fecha) { UI.toast('Falta la fecha.', 'error'); return false; }
        p.movimientos.push({ id: Store.id(), tipo, monto, fecha: v.fecha, nota: v.nota });
        Store.guardar();
        UI.toast(esCompra ? 'Compra anotada ✓' : 'Pago anotado ✓');
        this.pintar();
      }
    }).el.querySelector('[data-todo]')?.addEventListener('click', ev => {
      const m = ev.target.closest('.modal');
      m.querySelector('[name=monto]').value = saldo;
    });
  },

  verHistorial(id) {
    const p = Store.data.proveedores.find(x => x.id === id);
    if (!p) return;
    const movs = p.movimientos.slice().sort((a, b) => (b.fecha + b.id).localeCompare(a.fecha + a.id));
    const comprado = p.movimientos.filter(m => m.tipo === 'compra').reduce((s, m) => s + m.monto, 0);
    const pagado = p.movimientos.filter(m => m.tipo === 'pago').reduce((s, m) => s + m.monto, 0);
    const saldo = comprado - pagado;

    const modal = UI.modal({
      titulo: 'Historial — ' + p.nombre,
      ancho: true,
      sinBotones: true,
      cuerpo: `
        <div class="resumen-hist">
          <div class="caja-numero neutro"><span class="num">${Fmt.dinero(comprado)}</span><span class="lbl">Total comprado</span></div>
          <div class="caja-numero ok"><span class="num">${Fmt.dinero(pagado)}</span><span class="lbl">Total pagado</span></div>
          <div class="caja-numero ${saldo > 0.5 ? 'deuda' : 'ok'}"><span class="num">${Fmt.dinero(Math.max(0, saldo))}</span><span class="lbl">Le debo</span></div>
        </div>
        ${movs.length ? movs.map(m => `
          <div class="hist-fila">
            <div><strong>${m.tipo === 'compra' ? '🧾 Compra' : '💵 Pago'}</strong> · ${Fmt.fecha(m.fecha)}
              ${m.nota ? `<small>${UI.esc(m.nota)}</small>` : ''}</div>
            <div class="${m.tipo === 'compra' ? 'mas' : 'menos'}">${m.tipo === 'compra' ? '+' : '−'} ${Fmt.dinero(m.monto)}</div>
            <button class="btn btn-peligro-sec btn-chico" data-del="${m.id}" aria-label="Borrar este movimiento">🗑️</button>
          </div>`).join('') : '<div class="vacio">Todavía no hay movimientos.</div>'}
        <p style="margin:14px 0 0;color:#55616a">🧾 suma a lo que debo · 💵 lo resta</p>`
    });
    modal.el.addEventListener('click', e => {
      const b = e.target.closest('[data-del]');
      if (!b) return;
      UI.confirmar({
        titulo: '¿Borrar este movimiento?',
        mensaje: 'Se quitará de la cuenta del proveedor.',
        si: 'Sí, borrar',
        peligro: true,
        alConfirmar: () => {
          p.movimientos = p.movimientos.filter(m => m.id !== b.dataset.del);
          Store.guardar();
          modal.cerrar();
          this.pintar();
          this.verHistorial(id);
        }
      });
    });
  },

  eliminar(id) {
    const p = Store.data.proveedores.find(x => x.id === id);
    if (!p) return;
    UI.confirmar({
      titulo: '¿Eliminar proveedor?',
      mensaje: `Se eliminará <strong>${UI.esc(p.nombre)}</strong> con todo su historial de cuentas. Esto no se puede deshacer.`,
      si: 'Sí, eliminar',
      peligro: true,
      alConfirmar: () => {
        Store.data.proveedores = Store.data.proveedores.filter(x => x.id !== id);
        Store.data.productos.forEach(pr => { if (pr.proveedorId === id) pr.proveedorId = ''; });
        Store.guardar();
        UI.toast('Proveedor eliminado');
        this.pintar();
      }
    });
  }
};
