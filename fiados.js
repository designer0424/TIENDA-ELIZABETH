/* =========================================================
   fiados.js — ¿Quién me debe? Bloque, apartamento, nombre y cuánto debe
   "Fiado" = lo que se llevó sin pagar. "Abono" = lo que ya me pagó.
   ========================================================= */

const Fiados = {
  busqueda: '',
  mostrarPagados: false,
  orden: 'deuda',

  etiqueta(c) { return `Bloque ${c.bloque} · Apto ${c.apto}`; },

  /* Busca al vecino (mismo bloque + apto + nombre); si no existe lo crea */
  obtenerOCrear({ bloque, apto, nombre, telefono }) {
    const n = UI.norm;
    let c = Store.data.clientes.find(x => n(x.bloque) === n(bloque) && n(x.apto) === n(apto) && n(x.nombre) === n(nombre));
    if (!c) {
      c = { id: Store.id(), bloque, apto, nombre, telefono: telefono || '', movimientos: [] };
      Store.data.clientes.push(c);
    } else if (telefono && !c.telefono) {
      c.telefono = telefono;
    }
    return c;
  },

  render() {
    const cont = document.getElementById('vista-fiados');
    cont.innerHTML = `
      <div class="titulo-vista">
        <h2>📒 ¿Quién me debe?</h2>
        <button class="btn btn-sol" id="btn-nuevo-fiado">➕ Anotar fiado</button>
      </div>
      <div class="barra-herramientas">
        <input type="search" id="buscar-fiado" class="buscador" placeholder="🔍 Buscar por nombre, bloque o apto..." value="${UI.esc(this.busqueda)}" autocomplete="off">
        <select id="orden-fiado" class="chip-select" aria-label="Ordenar">
          <option value="deuda" ${this.orden === 'deuda' ? 'selected' : ''}>Ordenar: el que más debe</option>
          <option value="apto" ${this.orden === 'apto' ? 'selected' : ''}>Ordenar: bloque y apto</option>
          <option value="nombre" ${this.orden === 'nombre' ? 'selected' : ''}>Ordenar: nombre</option>
        </select>
        <label class="chip-check"><input type="checkbox" id="ver-pagados" ${this.mostrarPagados ? 'checked' : ''}> Mostrar también los que ya pagaron</label>
      </div>
      <div id="resumen-fiados" class="resumen-linea"></div>
      <div id="lista-fiados" class="lista"></div>`;

    document.getElementById('btn-nuevo-fiado').onclick = () => this.formNuevo();
    document.getElementById('buscar-fiado').oninput = e => { this.busqueda = e.target.value; this.pintar(); };
    document.getElementById('orden-fiado').onchange = e => { this.orden = e.target.value; this.pintar(); };
    document.getElementById('ver-pagados').onchange = e => { this.mostrarPagados = e.target.checked; this.pintar(); };
    document.getElementById('lista-fiados').onclick = e => {
      const b = e.target.closest('[data-act]');
      if (!b) return;
      const id = b.dataset.id, a = b.dataset.act;
      if (a === 'mas') this.formMovimiento(id, 'fiado');
      if (a === 'abono') this.formMovimiento(id, 'abono');
      if (a === 'historial') this.verHistorial(id);
      if (a === 'eliminar') this.eliminar(id);
    };
    this.pintar();
  },

  pintar() {
    const todos = Store.data.clientes;
    const cont = document.getElementById('lista-fiados');
    const q = UI.norm(this.busqueda);

    let items = todos.filter(c => {
      const txt = UI.norm(`${c.nombre} bloque ${c.bloque} apto ${c.apto} ${c.bloque} ${c.apto}`);
      return (!q || txt.includes(q)) && (this.mostrarPagados || Calc.saldoCliente(c) > 0.5);
    });
    const cmp = (a, b) => String(a).localeCompare(String(b), 'es', { numeric: true });
    items.sort((a, b) => {
      if (this.orden === 'apto') return cmp(a.bloque, b.bloque) || cmp(a.apto, b.apto);
      if (this.orden === 'nombre') return cmp(a.nombre, b.nombre);
      return Calc.saldoCliente(b) - Calc.saldoCliente(a);
    });

    const deudores = todos.filter(c => Calc.saldoCliente(c) > 0.5);
    const total = deudores.reduce((s, c) => s + Calc.saldoCliente(c), 0);
    document.getElementById('resumen-fiados').innerHTML =
      `Me deben en total: <strong style="color:var(--rojo)">${Fmt.dinero(total)}</strong> · ${deudores.length} persona${deudores.length === 1 ? '' : 's'}`;

    if (!todos.length) {
      cont.innerHTML = `<div class="vacio">Nadie le debe todavía. 🎉<br>Cuando fíe algo, anótelo aquí.<br>
        <button class="btn btn-sol btn-grande" id="btn-primer-fiado">➕ Anotar fiado</button></div>`;
      document.getElementById('btn-primer-fiado').onclick = () => this.formNuevo();
      return;
    }
    if (!items.length) {
      cont.innerHTML = `<div class="vacio">${q ? 'No encontré a nadie con eso.' : 'Nadie le debe en este momento. 🎉'}</div>`;
      return;
    }

    cont.innerHTML = items.map(c => {
      const s = Calc.saldoCliente(c);
      const debe = s > 0.5;
      const wa = debe && c.telefono
        ? `<a class="btn btn-sec btn-chico" target="_blank" rel="noopener" href="https://wa.me/${Fmt.telWhatsapp(c.telefono)}?text=${encodeURIComponent(`Hola ${c.nombre}, le recuerdo amablemente que tiene un saldo pendiente de ${Fmt.dinero(s)} en la tienda. ¡Muchas gracias!`)}">💬 Recordar</a>`
        : '';
      return `
        <article class="tarjeta ${debe ? 'peligro' : 'ok'}">
          <div class="tarjeta-info">
            <h3>🏢 ${UI.esc(this.etiqueta(c))}</h3>
            <p class="sub"><strong>${UI.esc(c.nombre)}</strong>${c.telefono ? ' · 📞 ' + UI.esc(c.telefono) : ''}</p>
          </div>
          <div class="caja-numero ${debe ? 'deuda' : 'ok'}"><span class="num">${debe ? Fmt.dinero(s) : '$ 0'}</span><span class="lbl">${debe ? 'Debe' : 'Al día ✓'}</span></div>
          <div class="acciones">
            <button class="btn btn-prim btn-chico" data-act="mas" data-id="${c.id}">➕ Fiar más</button>
            <button class="btn btn-sol btn-chico" data-act="abono" data-id="${c.id}">💵 Pagó / Abonó</button>
            <button class="btn btn-sec btn-chico" data-act="historial" data-id="${c.id}">📋 Historial</button>
            ${wa}
            <button class="btn btn-peligro-sec btn-chico" data-act="eliminar" data-id="${c.id}">🗑️</button>
          </div>
        </article>`;
    }).join('');
  },

  /* Anotar un fiado nuevo (vecino nuevo o existente) */
  formNuevo() {
    const nombres = [...new Set(Store.data.clientes.map(c => c.nombre))];
    UI.modal({
      titulo: '➕ Anotar fiado',
      cuerpo: `
        <div class="fila2">
          <label>Bloque
            <input name="bloque" type="text" placeholder="Ej: 5">
          </label>
          <label>Apartamento
            <input name="apto" type="text" placeholder="Ej: 302">
          </label>
        </div>
        <label>Nombre de la persona
          <input name="nombre" type="text" list="lista-nombres" placeholder="Ej: María Pérez">
          <datalist id="lista-nombres">${nombres.map(n => `<option value="${UI.esc(n)}">`).join('')}</datalist>
        </label>
        <label>Teléfono (opcional)
          <input name="telefono" type="tel" inputmode="tel" placeholder="Para enviarle un recordatorio por WhatsApp">
        </label>
        <label>¿Cuánto debe?
          <input name="monto" type="number" min="0" step="any" inputmode="decimal" placeholder="Ej: 25000">
        </label>
        <label>¿Qué se llevó? (opcional)
          <input name="nota" type="text" placeholder="Ej: leche, pan y huevos">
        </label>
        <p style="margin:0;color:#55616a">Si esa persona ya estaba anotada, se suma a lo que ya debe.</p>`,
      alGuardar: m => {
        const v = UI.valores(m);
        const monto = Number(v.monto);
        if (!v.bloque) { UI.toast('Falta el bloque.', 'error'); return false; }
        if (!v.apto) { UI.toast('Falta el apartamento.', 'error'); return false; }
        if (!v.nombre) { UI.toast('Falta el nombre.', 'error'); return false; }
        if (v.monto === '' || isNaN(monto) || monto <= 0) { UI.toast('Escriba cuánto debe (mayor a cero).', 'error'); return false; }
        const c = this.obtenerOCrear(v);
        c.movimientos.push({ id: Store.id(), tipo: 'fiado', monto, fecha: Fmt.hoy(), nota: v.nota });
        Store.guardar();
        UI.toast('Fiado anotado ✓');
        this.pintar();
      }
    });
  },

  formMovimiento(id, tipo) {
    const c = Store.data.clientes.find(x => x.id === id);
    if (!c) return;
    const esFiado = tipo === 'fiado';
    const saldo = Calc.saldoCliente(c);
    const modal = UI.modal({
      titulo: (esFiado ? '➕ Fiar más — ' : '💵 Pagó / Abonó — ') + c.nombre,
      cuerpo: `
        <p class="msg-grande">${UI.esc(this.etiqueta(c))}${saldo > 0.5 ? `<br>Debe <strong>${Fmt.dinero(saldo)}</strong>.` : ''}</p>
        <label>${esFiado ? 'Valor que se llevó fiado' : 'Valor que pagó'}
          <input name="monto" type="number" min="0" step="any" inputmode="decimal" placeholder="Ej: 10000">
        </label>
        ${!esFiado && saldo > 0.5 ? `<button class="btn btn-sec btn-chico" type="button" data-todo style="margin:-6px 0 14px">Pagó todo (${Fmt.dinero(saldo)})</button>` : ''}
        <label>Nota (opcional)
          <input name="nota" type="text" placeholder="${esFiado ? 'Ej: gaseosa y pan' : 'Ej: pagó en efectivo'}">
        </label>`,
      alGuardar: m => {
        const v = UI.valores(m);
        const monto = Number(v.monto);
        if (v.monto === '' || isNaN(monto) || monto <= 0) { UI.toast('Escriba un valor mayor a cero.', 'error'); return false; }
        c.movimientos.push({ id: Store.id(), tipo, monto, fecha: Fmt.hoy(), nota: v.nota });
        Store.guardar();
        UI.toast(esFiado ? 'Fiado anotado ✓' : (Calc.saldoCliente(c) <= 0.5 ? 'Pagó todo, ¡quedó al día! ✓' : 'Abono anotado ✓'));
        this.pintar();
      }
    });
    const btnTodo = modal.el.querySelector('[data-todo]');
    if (btnTodo) btnTodo.onclick = () => { modal.el.querySelector('[name=monto]').value = saldo; };
  },

  verHistorial(id) {
    const c = Store.data.clientes.find(x => x.id === id);
    if (!c) return;
    const movs = c.movimientos.slice().sort((a, b) => (b.fecha + b.id).localeCompare(a.fecha + a.id));
    const saldo = Calc.saldoCliente(c);
    const modal = UI.modal({
      titulo: `Historial — ${c.nombre}`,
      ancho: true,
      sinBotones: true,
      cuerpo: `
        <p class="msg-grande">🏢 ${UI.esc(this.etiqueta(c))}</p>
        <div class="resumen-hist">
          <div class="caja-numero ${saldo > 0.5 ? 'deuda' : 'ok'}"><span class="num">${Fmt.dinero(Math.max(0, saldo))}</span><span class="lbl">${saldo > 0.5 ? 'Debe' : 'Al día ✓'}</span></div>
        </div>
        ${movs.length ? movs.map(m => `
          <div class="hist-fila">
            <div><strong>${m.tipo === 'fiado' ? '📒 Fiado' : '💵 Pagó'}</strong> · ${Fmt.fecha(m.fecha)}
              ${m.nota ? `<small>${UI.esc(m.nota)}</small>` : ''}</div>
            <div class="${m.tipo === 'fiado' ? 'mas' : 'menos'}">${m.tipo === 'fiado' ? '+' : '−'} ${Fmt.dinero(m.monto)}</div>
            <button class="btn btn-peligro-sec btn-chico" data-del="${m.id}" aria-label="Borrar este movimiento">🗑️</button>
          </div>`).join('') : '<div class="vacio">Todavía no hay movimientos.</div>'}`
    });
    modal.el.addEventListener('click', e => {
      const b = e.target.closest('[data-del]');
      if (!b) return;
      UI.confirmar({
        titulo: '¿Borrar este movimiento?',
        mensaje: 'Se quitará de la cuenta y cambiará lo que debe.',
        si: 'Sí, borrar',
        peligro: true,
        alConfirmar: () => {
          c.movimientos = c.movimientos.filter(m => m.id !== b.dataset.del);
          Store.guardar();
          modal.cerrar();
          this.pintar();
          this.verHistorial(id);
        }
      });
    });
  },

  eliminar(id) {
    const c = Store.data.clientes.find(x => x.id === id);
    if (!c) return;
    const saldo = Calc.saldoCliente(c);
    UI.confirmar({
      titulo: '¿Eliminar a esta persona?',
      mensaje: `Se eliminará a <strong>${UI.esc(c.nombre)}</strong> (${UI.esc(this.etiqueta(c))}) con todo su historial.${saldo > 0.5 ? `<br><br>⚠️ Todavía debe <strong>${Fmt.dinero(saldo)}</strong>.` : ''}`,
      si: 'Sí, eliminar',
      peligro: true,
      alConfirmar: () => {
        Store.data.clientes = Store.data.clientes.filter(x => x.id !== id);
        Store.data.ventas.forEach(v => { if (v.clienteId === id) v.clienteId = ''; });
        Store.guardar();
        UI.toast('Eliminado');
        this.pintar();
      }
    });
  }
};
