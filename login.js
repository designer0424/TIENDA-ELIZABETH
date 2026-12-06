/* =========================================================
   login.js — Pantalla para entrar con correo y contraseña
   ========================================================= */

const Login = {
  textoError(e) {
    const c = e && e.code;
    if (c === 'auth/invalid-credential' || c === 'auth/wrong-password' || c === 'auth/user-not-found' || c === 'auth/invalid-login-credentials')
      return 'El correo o la contraseña no son correctos.';
    if (c === 'auth/invalid-email') return 'Ese correo no es válido.';
    if (c === 'auth/too-many-requests') return 'Demasiados intentos. Espere unos minutos e intente otra vez.';
    if (c === 'auth/network-request-failed') return 'No hay internet. Revise la conexión.';
    return 'No se pudo entrar. Revise su internet e intente otra vez.';
  },

  /* soloAviso = true muestra solo el mensaje y un botón para reintentar */
  mostrar(mensaje, soloAviso) {
    document.body.classList.add('sin-sesion');
    const el = document.getElementById('pantalla-login');
    el.hidden = false;
    const nombre = (Store.data && Store.data.config.nombreTienda) || 'Mi Tienda';

    if (soloAviso) {
      el.innerHTML = `
        <div class="login-caja">
          <div class="login-logo">🏪</div>
          <h2>${UI.esc(nombre)}</h2>
          <p class="login-error">${UI.esc(mensaje)}</p>
          <button class="btn btn-sol btn-grande" id="btn-reintentar" style="width:100%">🔄 Intentar otra vez</button>
        </div>`;
      document.getElementById('btn-reintentar').onclick = () => location.reload();
      return;
    }

    el.innerHTML = `
      <div class="login-caja">
        <div class="login-logo">🏪</div>
        <h2>${UI.esc(nombre)}</h2>
        <p>Escriba su correo y contraseña para entrar</p>
        <form id="form-login" novalidate>
          <label>Correo
            <input name="email" type="email" autocomplete="username" inputmode="email" placeholder="correo@ejemplo.com">
          </label>
          <label>Contraseña
            <input name="clave" id="login-clave" type="password" autocomplete="current-password">
          </label>
          <label class="chip-check" style="margin-bottom:14px"><input type="checkbox" id="ver-clave"> Mostrar la contraseña</label>
          <p class="login-error" id="login-error" ${mensaje ? '' : 'hidden'}>${UI.esc(mensaje || '')}</p>
          <button class="btn btn-sol btn-grande" id="btn-entrar" type="submit" style="width:100%">Entrar</button>
        </form>
      </div>`;

    const form = document.getElementById('form-login');
    const err = document.getElementById('login-error');
    document.getElementById('ver-clave').onchange = e => {
      document.getElementById('login-clave').type = e.target.checked ? 'text' : 'password';
    };
    form.onsubmit = async ev => {
      ev.preventDefault();
      const email = form.elements.email.value.trim();
      const clave = form.elements.clave.value;
      if (!email || !clave) { err.textContent = 'Escriba su correo y su contraseña.'; err.hidden = false; return; }
      const btn = document.getElementById('btn-entrar');
      btn.disabled = true; btn.textContent = 'Entrando…'; err.hidden = true;
      try {
        await Nube.entrar(email, clave);
      } catch (e) {
        err.textContent = this.textoError(e); err.hidden = false;
        btn.disabled = false; btn.textContent = 'Entrar';
        return;
      }
      App.entrarNube();
    };
    setTimeout(() => form.elements.email.focus(), 50);
  }
};
