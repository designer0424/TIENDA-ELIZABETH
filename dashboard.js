/* =========================================================
   dashboard.js — Pantalla de inicio: resumen del negocio
   ========================================================= */

const Dashboard = {
  render() {
    const d = Store.data;
    const hoy = Fmt.hoy();
    const ventasHoy = d.ventas.filter(v => v.fecha === hoy);
    const totalHoy = ventasHoy.reduce((s, v) => s + v.total, 0);
    const gananciaHoy = ventasHoy.reduce((s, v) => s + v.items.reduce((a, it) => a + (it.precio - it.costo) * it.cantidad, 0), 0);
    const porCobrar = d.clientes.reduce((s, c) => s + Math.max(0, Calc.saldoCliente(c)), 0);
    const deudores = d.clientes.filter(c => Calc.saldoCliente(c) > 0.5)
      .sort((a, b) => Calc.saldoCliente(b) - Calc.saldoCliente(a));
    const porPagar = d.proveedores.reduce((s, p) => s + Math.max(0, Calc.saldoProveedor(p)), 0);
    const valorInv = d.productos.reduce((s, p) => s + p.costo * p.stock, 0);
    const bajos = d.productos.filter(p => Calc.estadoStock(p) !== 'ok').sort((a, b) => a.stock - b.stock);

    const hayDatos = d.productos.length || d.clientes.length || d.proveedores.length;
    const sinRespaldo = hayDatos && Fmt.diasDesde(d.config.ultimoRespaldo) > 7;

    document.getElementById('vista-inicio').innerHTML = `
      <div class="titulo-vista"><h2>🏠 Resumen de la tienda</h2></div>

      ${sinRespaldo ? `
        <div class="aviso">
          <p>💾 ${d.config.ultimoRespaldo ? 'Hace más de una semana que no guarda un respaldo.' : 'Todavía no ha guardado ningún respaldo.'} Es una copia de seguridad de su información.</p>
          <button class="btn btn-sol" data-ir="respaldo">Guardar respaldo</button>
        </div>` : ''}

      <div class="acciones-rapidas">
        <button class="btn btn-sol" data-ir="vender">🛒 Vender</button>
        <button class="btn btn-prim" data-ir="fiados">📒 Anotar un fiado</button>
        <button class="btn btn-prim" data-ir="productos">📦 Ver productos</button>
        <button class="btn btn-prim" data-ir="proveedores">🚚 Proveedores</button>
      </div>

      <h3 class="subtitulo">Hoy</h3>
      <div class="stats">
        <div class="stat sol"><div class="etiqueta">Vendido hoy</div><div class="valor">${Fmt.dinero(totalHoy)}</div><div class="nota">${ventasHoy.length} venta${ventasHoy.length === 1 ? '' : 's'}</div></div>
        <div class="stat verde"><div class="etiqueta">Ganancia de hoy</div><div class="valor">${Fmt.dinero(gananciaHoy)}</div><div class="nota">Venta menos precio de compra</div></div>
      </div>

      <h3 class="subtitulo">Cuentas</h3>
      <div class="stats">
        <div class="stat rojo"><div class="etiqueta">Me deben (fiados)</div><div class="valor">${Fmt.dinero(porCobrar)}</div><div class="nota">${deudores.length} persona${deudores.length === 1 ? '' : 's'}</div></div>
        <div class="stat rojo"><div class="etiqueta">Debo a proveedores</div><div class="valor">${Fmt.dinero(porPagar)}</div></div>
        <div class="stat"><div class="etiqueta">Mercancía en la tienda</div><div class="valor">${Fmt.dinero(valorInv)}</div><div class="nota">${d.productos.length} producto${d.productos.length === 1 ? '' : 's'} · a precio de compra</div></div>
      </div>

      <div class="vender-grid" style="margin-top:20px">
        <div class="caja">
          <h3 style="color:var(--marino);margin-bottom:8px">⚠️ Se está acabando</h3>
          ${bajos.length ? bajos.slice(0, 8).map(p => `
            <div class="fila-simple"><span>${UI.esc(p.nombre)}</span>
              <strong style="color:${p.stock <= 0 ? 'var(--rojo)' : '#7a5200'}">${p.stock <= 0 ? 'Agotado' : 'Quedan ' + Fmt.cantidad(p.stock)}</strong></div>`).join('')
            + (bajos.length > 8 ? `<p style="margin:10px 0 0">y ${bajos.length - 8} más…</p>` : '')
            : '<p style="margin:0">Todo bien, hay suficiente de todo. ✓</p>'}
        </div>
        <div class="caja">
          <h3 style="color:var(--marino);margin-bottom:8px">📒 Los que más me deben</h3>
          ${deudores.length ? deudores.slice(0, 5).map(c => `
            <div class="fila-simple"><span>${UI.esc(c.nombre)}<br><small>${UI.esc(Fiados.etiqueta(c))}</small></span>
              <strong style="color:var(--rojo)">${Fmt.dinero(Calc.saldoCliente(c))}</strong></div>`).join('')
            : '<p style="margin:0">Nadie le debe nada. 🎉</p>'}
        </div>
      </div>

      ${!hayDatos ? `
        <div class="vacio" style="margin-top:20px">👋 ¡Bienvenida! Para empezar, vaya a <strong>Productos</strong> y agregue lo que vende.</div>` : ''}`;

    document.getElementById('vista-inicio').querySelectorAll('[data-ir]').forEach(b => {
      b.onclick = () => App.ir(b.dataset.ir);
    });
  }
};
