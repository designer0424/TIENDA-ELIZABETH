/* =========================================================
   nube.js — Guardado en la nube con Firebase (Auth + Firestore)

   Los datos viven en un documento:  tiendas/{uid}
     { datos: "<JSON de toda la tienda>", version: N, actualizado: fecha }
   Una copia automática por día en:  tiendas/{uid}/historial/{AAAA-MM-DD}

   - Se guarda solo, unos instantes después de cada cambio.
   - Si no hay internet, queda pendiente y se reintenta solo.
   - Si el mismo usuario cambia datos desde otro aparato al mismo
     tiempo, se detecta (campo "version") y se carga lo más nuevo.
   ========================================================= */

const Nube = {
  auth: null,
  db: null,
  usuario: null,
  version: 0,
  pendiente: false,
  subiendo: false,
  temporizador: null,
  reintento: null,
  avisoPermiso: false,
  comenzado: false,

  activa() {
    const c = (typeof CONFIG !== 'undefined' && CONFIG.firebase) || {};
    return !!(c.apiKey && c.projectId && !/PEGAR/i.test(c.apiKey + c.projectId));
  },

  disponible() { return typeof firebase !== 'undefined'; },

  iniciar() {
    if (!firebase.apps.length) firebase.initializeApp(CONFIG.firebase);
    this.auth = firebase.auth();
    this.db = firebase.firestore();
  },

  ref() { return this.db.collection('tiendas').doc(this.usuario.uid); },

  /* ---------- Sesión ---------- */
  sesion() {
    return new Promise(resolve => {
      const quitar = this.auth.onAuthStateChanged(u => { quitar(); this.usuario = u || null; resolve(this.usuario); });
    });
  },

  async entrar(email, clave) {
    const cred = await this.auth.signInWithEmailAndPassword(email, clave);
    this.usuario = cred.user;
    return cred.user;
  },

  async salir() {
    try { await this.auth.signOut(); } catch (e) { /* sin problema */ }
    this.usuario = null;
    try { localStorage.removeItem(DB_KEY); } catch (e) { /* sin problema */ }
  },

  /* ---------- Descarga ---------- */
  async descargar() {
    const snap = await this.ref().get();
    if (!snap.exists) return null;
    const d = snap.data();
    return { data: JSON.parse(d.datos || '{}'), version: d.version || 0 };
  },

  async cargarInicial() {
    const fila = await this.descargar();
    if (!fila) {
      // Primera vez: sube lo que haya guardado en este navegador (o vacío)
      Store.cargar();
      await this.ref().set({
        datos: JSON.stringify(Store.data),
        version: 1,
        actualizado: firebase.firestore.FieldValue.serverTimestamp()
      });
      this.version = 1;
    } else {
      Store.fijar(fila.data);
      this.version = fila.version;
    }
    this.snapshotDiario();
  },

  /* ---------- Subida ---------- */
  programar() {
    this.pendiente = true;
    this.pintarEstado('guardando');
    clearTimeout(this.temporizador);
    this.temporizador = setTimeout(() => this.subir(), 700);
  },

  async subir() {
    if (this.subiendo || !this.pendiente || !this.usuario) return;
    const datos = JSON.stringify(Store.data);
    if (datos.length > 950000) {
      UI.toast('La información ya es demasiado grande para guardarla. Haga un respaldo y borre ventas viejas.', 'error');
      this.pintarEstado('error');
      return;
    }
    this.subiendo = true;
    this.pendiente = false;
    const nueva = this.version + 1;
    const ref = this.ref();
    try {
      await this.db.runTransaction(async tx => {
        const snap = await tx.get(ref);
        const actual = snap.exists ? (snap.data().version || 0) : 0;
        if (actual !== this.version) throw { conflicto: true };
        tx.set(ref, { datos, version: nueva, actualizado: firebase.firestore.FieldValue.serverTimestamp() });
      });
      this.version = nueva;
      this.subiendo = false;
      if (this.pendiente) {
        this.subir();
      } else {
        this.pintarEstado('listo');
        if (this.reintento) { clearInterval(this.reintento); this.reintento = null; }
      }
    } catch (e) {
      this.subiendo = false;
      if (e && e.conflicto) { await this.conflicto(); return; }
      this.pendiente = true;
      this.pintarEstado('error');
      if (e && (e.code === 'permission-denied' || e.code === 'unauthenticated') && !this.avisoPermiso) {
        this.avisoPermiso = true;
        UI.toast('No tiene permiso para guardar en la nube. Revise las reglas de Firestore (ver la guía).', 'error');
      }
      this.reintentar();
    }
  },

  reintentar() {
    if (this.reintento) return;
    this.reintento = setInterval(() => {
      if (!this.pendiente) { clearInterval(this.reintento); this.reintento = null; return; }
      this.subir();
    }, 15000);
  },

  async conflicto() {
    try {
      const fila = await this.descargar();
      if (fila) { Store.fijar(fila.data); this.version = fila.version; }
    } catch (e) { /* se reintentará al volver a abrir */ }
    this.pendiente = false;
    this.pintarEstado('listo');
    document.querySelectorAll('.overlay').forEach(o => o.remove());
    UI.toast('Otro aparato cambió la información. Se cargó la versión más reciente; revise lo último que hizo.', 'error');
    App.refrescar();
  },

  /* Al volver a la pantalla, trae los cambios hechos desde otro aparato */
  async sincronizar() {
    if (!this.usuario || this.pendiente || this.subiendo) return;
    if (document.querySelector('.overlay')) return;
    try {
      const fila = await this.descargar();
      if (!fila || fila.version <= this.version) return;
      Store.fijar(fila.data);
      this.version = fila.version;
      App.refrescar();
    } catch (e) { /* sin internet: no pasa nada */ }
  },

  comenzar() {
    if (this.comenzado) return;
    this.comenzado = true;
    document.addEventListener('visibilitychange', () => { if (!document.hidden) this.sincronizar(); });
    window.addEventListener('online', () => { this.subir(); this.sincronizar(); });
    this.pintarEstado('listo');
  },

  /* ---------- Copias automáticas (una por día, se guardan 30) ---------- */
  async snapshotDiario() {
    try {
      const col = this.ref().collection('historial');
      const doc = col.doc(Fmt.hoy());
      const s = await doc.get();
      if (s.exists) return;
      await doc.set({ datos: JSON.stringify(Store.data), creado: firebase.firestore.FieldValue.serverTimestamp() });
      const todos = await col.get();
      if (todos.size > 30) {
        const ids = todos.docs.map(d => d.id).sort();
        await Promise.all(ids.slice(0, ids.length - 30).map(id => col.doc(id).delete()));
      }
    } catch (e) { /* si falla, se intenta otro día */ }
  },

  async listarCopias() {
    const todos = await this.ref().collection('historial').get();
    return todos.docs.map(d => d.id).sort().reverse();
  },

  async leerCopia(dia) {
    const s = await this.ref().collection('historial').doc(dia).get();
    if (!s.exists) throw new Error('No existe esa copia');
    return JSON.parse(s.data().datos);
  },

  /* ---------- Indicador arriba a la derecha ---------- */
  pintarEstado(estado) {
    const el = document.getElementById('estado-nube');
    if (!el) return;
    el.hidden = !this.usuario;
    const textos = { listo: '☁️ Guardado', guardando: '⏳ Guardando…', error: '⚠️ Sin conexión: se guardará solo' };
    el.textContent = textos[estado] || '';
    el.className = 'estado-nube ' + estado;
  }
};
