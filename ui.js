/* =========================================================
   ui.js — Ayudas de pantalla: ventanas, avisos, confirmaciones
   ========================================================= */

const UI = {
  esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  },

  // minúsculas y sin tildes, para buscar fácil
  norm(s) {
    return String(s == null ? '' : s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').trim();
  },

  toast(msg, tipo) {
    const el = document.createElement('div');
    el.className = 'toast ' + (tipo === 'error' ? 'error' : '');
    el.textContent = msg;
    document.getElementById('toasts').appendChild(el);
    setTimeout(() => el.remove(), tipo === 'error' ? 5000 : 3200);
  },

  /* Ventana emergente. alGuardar(el) puede devolver false para que no se cierre. */
  modal({ titulo, cuerpo, guardar = 'Guardar', cancelar = 'Cancelar', alGuardar, sinBotones = false, peligro = false, ancho = false }) {
    const overlay = document.createElement('div');
    overlay.className = 'overlay';
    overlay.innerHTML = `
      <div class="modal ${ancho ? 'ancho' : ''}" role="dialog" aria-modal="true">
        <div class="modal-head"><h2>${UI.esc(titulo)}</h2><button class="cerrar" aria-label="Cerrar">✕</button></div>
        <div class="modal-body">${cuerpo}</div>
        ${sinBotones ? '' : `<div class="modal-foot">
          <button class="btn btn-sec" data-cancel>${UI.esc(cancelar)}</button>
          <button class="btn ${peligro ? 'btn-peligro' : 'btn-prim'}" data-ok>${UI.esc(guardar)}</button>
        </div>`}
      </div>`;
    document.body.appendChild(overlay);

    const onKey = e => { if (e.key === 'Escape') cerrar(); };
    const cerrar = () => { overlay.remove(); document.removeEventListener('keydown', onKey); };
    document.addEventListener('keydown', onKey);

    overlay.querySelector('.cerrar').onclick = cerrar;
    const btnCancel = overlay.querySelector('[data-cancel]');
    if (btnCancel) btnCancel.onclick = cerrar;
    const btnOk = overlay.querySelector('[data-ok]');
    if (btnOk) {
      btnOk.onclick = () => {
        const r = alGuardar ? alGuardar(overlay) : true;
        if (r !== false) cerrar();
      };
      overlay.addEventListener('keydown', e => {
        if (e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file') {
          e.preventDefault();
          btnOk.click();
        }
      });
    }
    const primero = overlay.querySelector('input:not([type=hidden]):not([type=file]), select, textarea');
    if (primero) setTimeout(() => primero.focus(), 50);
    return { cerrar, el: overlay };
  },

  /* Pregunta de seguridad antes de borrar o hacer algo importante */
  confirmar({ titulo, mensaje, si = 'Sí, continuar', peligro = false, alConfirmar }) {
    return UI.modal({
      titulo,
      cuerpo: `<p class="msg-grande">${mensaje}</p>`,
      guardar: si,
      cancelar: 'No, volver',
      peligro,
      alGuardar: () => { alConfirmar(); }
    });
  },

  /* Lee todos los campos con atributo name dentro de una ventana */
  valores(el) {
    const out = {};
    el.querySelectorAll('[name]').forEach(i => {
      out[i.name] = i.type === 'checkbox' ? i.checked : i.value.trim();
    });
    return out;
  },

  descargar(nombre, contenido, mime) {
    const blob = new Blob([contenido], { type: mime || 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = nombre;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  },

  csv(filas) {
    const celda = v => '"' + String(v == null ? '' : v).replace(/"/g, '""') + '"';
    return '﻿' + filas.map(f => f.map(celda).join(';')).join('\r\n');
  }
};
