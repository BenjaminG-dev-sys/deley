// Identidad fija de DeLey (src/marca.js). La marca de cada negocio llega con su perfil.
const PROYECTO = window.__PROYECTO__;
const K = k => `${PROYECTO.slug}_${k}`;

const S = {
  token: leer(K('token')),
  usuario: leer(K('usuario')),
  catalogos: null,
  sesion: null,      // { usuario, rol, perfilFijo, perfiles[] }
  perfilId: leer(K('perfil')),
  clientes: [],
  productos: [],
  ruta: '',
  turno: 0           // sube con cada pantalla: ver enPantalla()
};

function leer(k) { try { return localStorage.getItem(k) || ''; } catch (_) { return ''; } }
function grabar(k, v) { try { v === null ? localStorage.removeItem(k) : localStorage.setItem(k, v); } catch (_) {} }

// ---------- Perfil activo ----------
// Admin: elige el perfil en el menú lateral. Facturador: queda fijo al suyo.
const esAdmin = () => S.sesion?.rol === 'admin';
const perfilActivo = () => S.sesion?.perfiles.find(p => p.id === S.perfilId) || S.sesion?.perfiles[0] || null;
const logoPerfil = p => `/api/perfiles/${p.id}/logo?t=${encodeURIComponent(S.token)}&v=${p._v || ''}`;
const VARS_TEMA = ['--brand', '--brand-strong', '--on-brand', '--primary', '--accent'];

function aplicarTema(p) {
  const raiz = document.documentElement;
  VARS_TEMA.forEach(v => raiz.style.removeProperty(v));
  if (p?.paleta && (p.colores?.primario || p.colores?.acento)) for (const [k, v] of Object.entries(p.paleta)) raiz.style.setProperty(k, v);
}

async function cargarSesion() {
  S.sesion = await api('GET', '/api/sesion');
  if (S.sesion.perfilFijo) S.perfilId = S.sesion.perfilFijo;
  if (!S.sesion.perfiles.some(p => p.id === S.perfilId)) S.perfilId = S.sesion.perfiles[0]?.id || '';
  grabar(K('perfil'), S.perfilId);
  aplicarTema(perfilActivo());
}

function cambiarPerfil(id) {
  if (!esAdmin() || id === S.perfilId) return;
  S.perfilId = id;
  grabar(K('perfil'), id);
  aplicarTema(perfilActivo());
  pintarPerfilLateral();
  actualizarAmbiente();
  enrutar();
  toast(`Trabajando como ${perfilActivo().nombre}`, 'ok');
}

const $ = (sel, el = document) => el.querySelector(sel);
const $$ = (sel, el = document) => [...el.querySelectorAll(sel)];
const h = t => String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const r2 = n => Math.round((Number(n) + Number.EPSILON) * 100) / 100;
const r6 = n => Math.round((Number(n) + Number.EPSILON) * 1e6) / 1e6;
const money = n => '$' + r2(n).toLocaleString('es-EC', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const fecha = iso => iso ? new Date(iso).toLocaleDateString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', timeZone: 'America/Guayaquil' }) : '';
const fechaHora = iso => iso ? new Date(iso).toLocaleString('es-EC', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit', timeZone: 'America/Guayaquil' }) : '';
const hoyISO = () => new Intl.DateTimeFormat('en-CA', { timeZone: 'America/Guayaquil' }).format(new Date());

// Trazo recto y esquinas vivas, como un sello de oficina. Cada icono nombra algo del oficio:
// barras de ventas, hoja nueva, talonario con copia, cliente, etiqueta de precio.
const P = {
  panel: '<path d="M4 21V11h4v10M10 21V4h4v17M16 21v-7h4v7M2 21h20"/>',
  nueva: '<path d="M5 3h9l5 5v13H5zM14 3v5h5M12 11v6M9 14h6"/>',
  docs: '<path d="M4 3h12v14H4zM8 21h12V7M7 7h6M7 11h6"/>',
  clientes: '<circle cx="12" cy="8" r="4"/><path d="M4 21c0-5 3-7 8-7s8 2 8 7"/>',
  productos: '<path d="M3 3h9l9 9-9 9-9-9zM7 7h1v1H7z"/>',
  config: '<path d="M3 6h9M18 6h3M12 3h6v6h-6zM3 17h3M12 17h9M6 14h6v6H6z"/>',
  check: '<path d="m4 12 5 5L20 6"/>',
  alerta: '<path d="M12 3 22 21H2zM12 9v6M12 17v2"/>',
  reloj: '<path d="M3 3h18v18H3zM12 7v6h5"/>',
  x: '<path d="M5 5l14 14M19 5 5 19"/>',
  bajar: '<path d="M12 3v12M6 10l6 6 6-6M4 21h16"/>',
  correo: '<path d="M3 5h18v14H3zM3 6l9 7 9-7"/>',
  recargar: '<path d="M20 11a8 8 0 1 0-2.3 5.7M20 4v7h-7"/>',
  ojo: '<path d="M2 12l5-5h10l5 5-5 5H7zM10 10h4v4h-4z"/>',
  ojoNo: '<path d="M2 12l5-5h10l5 5-5 5H7zM4 20 20 4"/>',
  basura: '<path d="M3 7h18M9 7V3h6v4M6 7l1 14h10l1-14"/>',
  editar: '<path d="M4 20v-5L15 4l5 5L9 20z"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  salir: '<path d="M14 3h6v18h-6M10 7l-5 5 5 5M5 12h10"/>',
  nc: '<path d="M5 3h14v18l-3.5-2.5L12 21l-3.5-2.5L5 21zM9 10h6"/>',
  mas: '<path d="M12 4v16M4 12h16"/>',
  info: '<path d="M4 3h16v18H4zM12 11v6M12 7v1"/>',
  abajo: '<path d="m6 9 6 6 6-6"/>',
  atras: '<path d="m15 5-7 7 7 7"/>',
  firma: '<path d="M3 16l4-9 4 9 3-6 3 6h4M3 21h18"/>',
  llave: '<path d="M3 8h8v8H3zM11 12h10v4M17 12v3"/>',
  imagen: '<path d="M3 4h18v16H3zM3 17l6-6 5 5 3-3 4 4M15 8h1v1h-1z"/>'
};
const ic = (n, cls = '') => `<svg class="${cls}" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="square" stroke-linejoin="miter" aria-hidden="true">${P[n] || ''}</svg>`;

const MARCA = (logo = 'logo') => `<img class="brand-logo" src="/img/${logo}.svg" alt="" width="32" height="32"><span class="brand-name">${h(PROYECTO.nombre)}</span>`;

// Logo del negocio o, si aún no lo sube, sus iniciales.
function imgLogo(p, alt = '') {
  if (p.tieneLogo) return `<img src="${logoPerfil(p)}" alt="${h(alt)}" width="250" height="100">`;
  const iniciales = p.nombre.split(/\s+/).filter(x => x.length > 2 || /^\d/.test(x)).slice(0, 2).map(x => x[0]).join('') || p.nombre[0] || '';
  return `<span class="iniciales" aria-hidden="true">${h(iniciales.toUpperCase())}</span>`;
}

function toast(msg, tipo = '') {
  const el = document.createElement('div');
  el.className = 'toast ' + tipo;
  el.innerHTML = `${ic(tipo === 'ok' ? 'check' : tipo === 'error' ? 'alerta' : 'info')}<span>${h(msg)}</span>`;
  $$('.toast.error').forEach(x => x.remove());
  if (tipo === 'error') {
    // Un error no desaparece solo: se va al cerrarlo, al cambiar de pantalla o con el siguiente aviso.
    el.setAttribute('role', 'alert');
    el.insertAdjacentHTML('beforeend', `<button class="btn btn-fantasma btn-icono" type="button" aria-label="Cerrar aviso">${ic('x')}</button>`);
    $('button', el).addEventListener('click', () => el.remove());
  } else setTimeout(() => el.remove(), 4200);
  $('#toasts').appendChild(el);
}

// ---------- Errores de formulario ----------
// Si el servidor dice qué campo corregir, el mensaje va debajo de ese campo y el foco entra en él.
// Si no lo dice, o el campo no está en pantalla, sale como aviso.
function mostrarError(err, ambito) {
  limpiarErrores(ambito);
  const campo = err.campo && ambito && $(`[name="${err.campo}"], [data-campo="${err.campo}"]`, ambito);
  if (campo) marcarCampo(campo, err.message); else toast(err.message, 'error');
}

function marcarCampo(input, mensaje) {
  const nota = document.createElement('span');
  nota.className = 'error-campo';
  nota.id = `${input.id}-error`;
  nota.innerHTML = `${ic('alerta')}<span>${h(mensaje)}</span>`;
  input.closest('.campo').appendChild(nota);
  input.dataset.ayuda = input.getAttribute('aria-describedby') || '';
  input.setAttribute('aria-describedby', `${nota.id} ${input.dataset.ayuda}`.trim());
  input.setAttribute('aria-invalid', 'true');
  input.addEventListener('input', () => limpiarErrores(input.closest('.campo')), { once: true });
  input.focus();
}

function limpiarErrores(ambito) {
  if (!ambito) return;
  $$('.error-campo', ambito).forEach(n => n.remove());
  $$('[aria-invalid]', ambito).forEach(i => {
    i.removeAttribute('aria-invalid');
    if (i.dataset.ayuda) i.setAttribute('aria-describedby', i.dataset.ayuda); else i.removeAttribute('aria-describedby');
  });
}

const OBLIGATORIO = '<p class="mini c12 nota-obligatorio">* Obligatorio</p>';

async function api(metodo, url, cuerpo, crudo) {
  let r;
  try {
    r = await fetch(url, {
      method: metodo,
      headers: { 'Content-Type': 'application/json', ...(S.token ? { Authorization: 'Bearer ' + S.token } : {}), ...(S.perfilId ? { 'X-Perfil': S.perfilId } : {}) },
      body: cuerpo ? JSON.stringify(cuerpo) : undefined
    });
  } catch (_) {
    throw new Error(`No hay conexión con el servidor de ${PROYECTO.nombre}. Revisa que esté encendido y vuelve a intentar.`);
  }
  if (r.status === 401 && S.token) {
    cerrarSesion();
    throw new Error('Tu sesión expiró. Inicia sesión otra vez.');
  }
  if (crudo) {
    if (!r.ok) throw errorDe(await r.json().catch(() => ({})));
    return r;
  }
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw errorDe(j);
  return j;
}

const errorDe = j => Object.assign(new Error(j.error || 'El servidor no pudo responder.'), { campo: j.campo });

function cerrarSesion() {
  if (S.token) fetch('/api/logout', { method: 'POST', headers: { Authorization: 'Bearer ' + S.token } }).catch(() => {});
  S.token = ''; S.usuario = ''; S.sesion = null; S.catalogos = null; S.turno++;
  grabar(K('token'), null); grabar(K('usuario'), null);
  aplicarTema(null);
  $$('.overlay').forEach(o => o.remove());
  $('#raiz').inert = false;
  $('#raiz').innerHTML = '';
  render();
}

// Cada pantalla pide datos y luego se dibuja. Si mientras tanto el usuario cambió de pantalla,
// la función que devuelve enPantalla() responde false y ya no se dibuja nada.
function enPantalla() {
  const turno = S.turno;
  return () => turno === S.turno;
}

// ---------- Estados de una lista ----------
const cargando = que => `<div class="vacio" role="status"><span class="spinner"></span><p>Cargando ${que}</p></div>`;
const vacio = (icono, titulo, texto, accion = '') => `<div class="vacio">${ic(icono)}<p class="vacio-titulo">${titulo}</p><p>${texto}</p>${accion}</div>`;
const falla = (que, e) => `<div class="vacio" role="alert">${ic('alerta')}<p class="vacio-titulo">No se pudo cargar: ${que}</p><p>${h(e.message)}</p><button class="btn" type="button" data-reintentar>${ic('recargar')}Reintentar</button></div>`;

function mostrarFalla(caja, que, e, reintentar) {
  caja.innerHTML = falla(que, e);
  $('[data-reintentar]', caja).addEventListener('click', reintentar);
}

// Pide y dibuja una lista: cargando, con datos, vacía, sin coincidencias o con error.
// Las respuestas que llegan tarde (escribir rápido, cambiar de pantalla) se descartan.
function listado({ caja, que, pedir, pintar, vacia, filtrada, quitarFiltros }) {
  let ultimo = 0;
  const cargar = async () => {
    const n = ++ultimo;
    if (!caja.children.length || $('.vacio', caja)) caja.innerHTML = cargando(que);
    let datos;
    try { datos = await pedir(); }
    catch (e) { if (n === ultimo && caja.isConnected) mostrarFalla(caja, que, new Error(`${e.message} Esto no quiere decir que la lista esté vacía.`), cargar); return; }
    if (n !== ultimo || !caja.isConnected) return;
    if (datos.length) return pintar(datos, cargar);
    if (!filtrada?.()) { caja.innerHTML = vacia; return; }
    caja.innerHTML = vacio('docs', 'Nada coincide con tu búsqueda', 'Prueba con otras palabras o quita los filtros.', '<button class="btn" type="button" data-quitar-filtros>Quitar filtros</button>');
    $('[data-quitar-filtros]', caja).addEventListener('click', () => { quitarFiltros(); cargar(); });
  };
  return cargar;
}

// ---------- Estado de un comprobante ----------
// Forma y palabra, no solo color: visto, reloj o alerta.
const ESTADOS = {
  AUTORIZADO: ['ok', 'check', 'Autorizado'],
  'EN PROCESO': ['warn', 'reloj', 'En proceso'],
  RECIBIDA: ['warn', 'reloj', 'Recibido por el SRI'],
  FIRMADO: ['warn', 'reloj', 'Firmado, sin enviar'],
  DEVUELTA: ['bad', 'alerta', 'Devuelto'],
  'NO AUTORIZADO': ['bad', 'alerta', 'No autorizado']
};
const marcaEstado = (tono, icono, texto) => `<span class="estado ${tono}">${ic(icono)}${h(texto)}</span>`;
const badge = estado => marcaEstado(...(ESTADOS[estado] || ['', 'info', estado]));
const etiqueta = texto => `<span class="etiqueta">${h(texto)}</span>`;
const nombreTipo = t => t === '04' ? 'Nota de crédito' : 'Factura';

// ---------- Diálogos ----------
// Mientras hay uno abierto, lo de atrás queda inerte; al cerrarlo, el foco vuelve a donde estaba.
// Escape, la X y tocar afuera preguntan antes de perder lo escrito; "Cancelar" cierra sin preguntar.
const PERDER_CAMBIOS = { titulo: '¿Descartar lo que escribiste?', texto: 'Este formulario todavía no se ha guardado.', accion: 'Descartar', cancelar: 'Seguir editando' };

function modal({ titulo, cuerpo, pie = '', ancho = false, drawer = false, alAbrir, alCerrar, alSalir }) {
  const origen = document.activeElement;
  const debajo = $$('.overlay').pop() || $('#raiz');
  const ov = document.createElement('div');
  const idTitulo = 'dlg-' + Math.random().toString(36).slice(2, 8);
  ov.className = 'overlay' + (drawer ? ' drawer-overlay' : '');
  ov.innerHTML = `<div class="${drawer ? 'drawer' : 'modal' + (ancho ? ' ancho' : '')}" role="dialog" aria-modal="true" aria-labelledby="${idTitulo}" tabindex="-1">
    <div class="modal-head"><h2 id="${idTitulo}">${titulo}</h2><button class="btn btn-fantasma btn-icono" type="button" data-cerrar aria-label="Cerrar">${ic('x')}</button></div>
    <div class="modal-body">${cuerpo}</div>
    ${pie ? `<div class="modal-foot">${pie}</div>` : ''}
  </div>`;
  const cerrar = () => {
    if (!ov.isConnected) return;
    ov.remove();
    document.removeEventListener('keydown', esc);
    debajo.inert = false;
    const destino = origen?.isConnected && origen !== document.body ? origen
      : origen?.dataset?.ver ? $(`[data-ver="${origen.dataset.ver}"]`) : null;
    (destino || $('.overlay [role=dialog]') || $('#tb-titulo'))?.focus({ preventScroll: true });
    alCerrar?.();
  };
  const salir = async () => { if (!alSalir || await confirmar(alSalir)) cerrar(); };
  const esc = e => { if (e.key === 'Escape' && !e.defaultPrevented && $$('.overlay').pop() === ov) salir(); };
  ov.addEventListener('input', () => { alSalir ??= PERDER_CAMBIOS; });
  ov.addEventListener('mousedown', e => { if (e.target === ov) salir(); });
  ov.addEventListener('click', e => {
    if (e.target.closest('.modal-foot [data-cerrar]')) cerrar();
    else if (e.target.closest('[data-cerrar]')) salir();
  });
  document.addEventListener('keydown', esc);
  document.body.appendChild(ov);
  debajo.inert = true;
  ($('.modal-body input:not([type=checkbox]), .modal-body select, .modal-body textarea', ov) || $('[role=dialog]', ov)).focus({ preventScroll: true });
  if (alAbrir) alAbrir(ov, cerrar);
  return { el: ov, cerrar };
}

// Pregunta antes de algo que no se puede deshacer. El foco empieza en la opción que no borra nada.
function confirmar({ titulo, texto, accion, cancelar = 'Cancelar' }) {
  return new Promise(responder => {
    let si = false;
    modal({
      titulo: h(titulo), cuerpo: `<p class="dialogo-texto" id="dlg-texto">${h(texto)}</p>`,
      pie: `<button class="btn" type="button" data-cerrar>${cancelar}</button><button class="btn btn-borrar" type="button" data-si>${accion}</button>`,
      alCerrar: () => responder(si),
      alAbrir: (el, cerrar) => {
        $('.modal', el).classList.add('chico');
        $('[role=dialog]', el).setAttribute('aria-describedby', 'dlg-texto');
        $('[data-si]', el).addEventListener('click', () => { si = true; cerrar(); });
        $('.modal-foot [data-cerrar]', el).focus();
      }
    });
  });
}

// Pide uno o varios correos. Responde el texto escrito, o null si se cancela.
function pedirCorreo({ titulo, etiqueta, ayuda, valor = '', accion }) {
  return new Promise(responder => {
    let correo = null;
    modal({
      titulo: h(titulo),
      cuerpo: `<form id="f-correo" novalidate><div class="campo"><label for="dlg-correo">${etiqueta}</label><input class="input" id="dlg-correo" type="email" multiple value="${h(valor)}" autocomplete="email" required><span class="ayuda">${ayuda}</span></div></form>`,
      pie: `<button class="btn" type="button" data-cerrar>Cancelar</button><button class="btn btn-primario" type="submit" form="f-correo" data-si>${accion}</button>`,
      alSalir: false,
      alCerrar: () => responder(correo),
      alAbrir: (el, cerrar) => {
        $('.modal', el).classList.add('chico');
        $('[data-si]', el).addEventListener('click', () => {
          const campo = $('#dlg-correo', el);
          limpiarErrores(el);
          if (!campo.checkValidity()) return marcarCampo(campo, 'Escribe un correo completo, como cliente@ejemplo.com.');
          correo = campo.value.trim(); cerrar();
        });
      }
    });
  });
}

function ocupado(btn, si, texto) {
  if (!btn) return;
  if (si) {
    btn.dataset.txt = btn.innerHTML;
    btn.innerHTML = `<span class="spinner"></span>${texto || 'Procesando…'}`;
    btn.disabled = true;
  } else {
    btn.innerHTML = btn.dataset.txt || btn.innerHTML;
    btn.disabled = false;
  }
}

function abrirConToken(url) {
  window.open(url + (url.includes('?') ? '&' : '?') + 't=' + encodeURIComponent(S.token) + '&p=' + encodeURIComponent(S.perfilId || ''), '_blank');
}

async function render() {
  const raiz = $('#raiz');
  const fallo = e => { mostrarFalla(raiz, PROYECTO.nombre, e, render); };
  if (!S.token) {
    let est;
    try { est = await api('GET', '/api/estado'); } catch (e) { return fallo(e); }
    raiz.innerHTML = vistaLogin(est.requiereRegistro);
    montarLogin(est.requiereRegistro);
    return;
  }
  if (!S.catalogos || !S.sesion) {
    try {
      [S.catalogos] = await Promise.all([api('GET', '/api/catalogos'), cargarSesion()]);
    } catch (e) { if (S.token) fallo(e); return; }
  }
  if (!$('.app')) { raiz.innerHTML = layout(); pintarPerfilLateral(); actualizarAmbiente(); }
  enrutar();
}

function vistaLogin(registro) {
  return `<main class="login">
    <section class="login-arte">
      <div class="brand">${MARCA('logo-sobre-amarillo')}</div>
      <div>
        <p class="lema">Tus facturas al SRI, con tu marca.</p>
        <p>Emite, firma y envía facturas y notas de crédito electrónicas. Tus datos y tu firma se quedan en tu propio servidor.</p>
      </div>
      <p class="mini">Software libre, con licencia MIT</p>
    </section>
    <section class="login-form">
      <div class="login-card">
        <div class="brand brand-movil">${MARCA()}</div>
        <h1>${registro ? 'Empieza con tu negocio' : 'Inicia sesión'}</h1>
        <p>${registro ? 'El nombre y el color aparecerán en tus facturas y correos. Podrás cambiarlos cuando quieras.' : 'Ingresa con tu usuario para emitir comprobantes.'}</p>
        <form id="form-login" novalidate>
          ${registro ? `<div class="campo"><label for="ln">Nombre del negocio</label><input class="input" id="ln" name="negocio" maxlength="60" autocomplete="organization" placeholder="Ej.: Panadería La Esquina"></div>
          ${campoColor('primario', 'Color del negocio', '', 'Opcional. El logo lo subes después.')}` : ''}
          <div class="campo"><label for="lu">Usuario</label><input class="input" id="lu" name="usuario" autocomplete="username" required></div>
          <div class="campo"><label for="lc">Contraseña</label><input class="input" id="lc" name="clave" type="password" autocomplete="${registro ? 'new-password' : 'current-password'}" required>${registro ? '<span class="ayuda">Mínimo 8 caracteres.</span>' : ''}</div>
          <div id="login-error" role="alert"></div>
          <button class="btn btn-primario" type="submit">${registro ? 'Crear cuenta y entrar' : 'Entrar'}</button>
        </form>
      </div>
    </section>
  </main>`;
}

function montarLogin(registro) {
  enlazarColores($('#form-login'));
  $('#form-login').addEventListener('submit', async e => {
    e.preventDefault();
    const btn = e.submitter || $('#form-login button');
    const datos = Object.fromEntries(new FormData(e.target));
    ocupado(btn, true, 'Verificando…');
    limpiarErrores(e.target); $('#login-error').innerHTML = '';
    try {
      const r = await api('POST', registro ? '/api/registro' : '/api/login', datos);
      S.token = r.token; S.usuario = r.usuario;
      grabar(K('token'), r.token); grabar(K('usuario'), r.usuario);
      if (registro) {
        await cargarSesion();
        location.hash = '#/inicio?paso=marca';
      } else if (!location.hash) location.hash = '#/panel';
      render();
    } catch (err) {
      if (err.campo) mostrarError(err, e.target);
      else $('#login-error').innerHTML = `<div class="aviso bad">${ic('alerta')}<span>${h(err.message)}</span></div>`;
      ocupado(btn, false);
    }
  });
}

const RUTAS = {
  panel: { titulo: 'Panel', icono: 'panel', vista: vistaPanel },
  nueva: { titulo: 'Nueva factura', icono: 'nueva', vista: vistaNueva },
  comprobantes: { titulo: 'Comprobantes', icono: 'docs', vista: vistaComprobantes },
  clientes: { titulo: 'Clientes', icono: 'clientes', vista: vistaClientes },
  productos: { titulo: 'Productos y servicios', icono: 'productos', vista: vistaProductos },
  config: { titulo: 'Configuración', icono: 'config', vista: vistaConfig },
  inicio: { titulo: 'Guía de inicio', vista: vistaInicio } // se abre desde el panel, no desde el menú
};
const tituloRuta = r => r === 'config' && !esAdmin() ? 'Mi cuenta' : RUTAS[r].titulo;

function layout() {
  const link = k => `<a href="#/${k}" data-ruta="${k}">${ic(RUTAS[k].icono)}<span>${tituloRuta(k)}</span></a>`;
  return `<button class="btn saltar" type="button" id="btn-saltar">Saltar al contenido</button><div class="app">
    <aside class="sidebar" id="menu">
      <div class="brand">${MARCA()}<button class="btn btn-fantasma btn-icono menu-cerrar" type="button" id="btn-menu-cerrar" aria-label="Cerrar menú">${ic('x')}</button></div>
      <div id="perfil-lateral"></div>
      <nav class="nav" aria-label="Principal">
        ${link('panel')}${link('nueva')}${link('comprobantes')}
        <div class="nav-sep"></div>
        ${link('clientes')}${link('productos')}${link('config')}
      </nav>
      <div class="sidebar-foot">
        <span class="ambiente" id="badge-ambiente"></span>
        <div class="usuario"><span><b>${h(S.usuario)}</b><small>${esAdmin() ? 'Administrador' : 'Facturador'}</small></span><button class="btn btn-fantasma btn-icono" type="button" id="btn-salir" title="Cerrar sesión" aria-label="Cerrar sesión">${ic('salir')}</button></div>
      </div>
    </aside>
    <div class="menu-fondo" id="menu-fondo"></div>
    <div class="main" id="principal">
      <header class="topbar">
        <button class="btn btn-fantasma btn-icono menu-btn" type="button" id="btn-menu" aria-label="Abrir menú" aria-expanded="false" aria-controls="menu">${ic('menu')}</button>
        <div class="topbar-titulo"><h1 id="tb-titulo" tabindex="-1"></h1><p class="contexto" id="tb-contexto"></p></div>
        <div class="topbar-acciones" id="tb-acciones"></div>
      </header>
      <main class="contenido" id="vista" tabindex="-1"></main>
    </div>
  </div>`;
}

// ---------- Menú en pantallas pequeñas ----------
function alternarMenu(abrir) {
  const app = $('.app');
  if (!app || app.classList.contains('menu-abierto') === abrir) return;
  app.classList.toggle('menu-abierto', abrir);
  $('#btn-menu').setAttribute('aria-expanded', String(abrir));
  $('#principal').inert = abrir;
  (abrir ? $('#btn-menu-cerrar') : $('#btn-menu')).focus();
}

document.addEventListener('click', e => {
  if (e.target.closest('#btn-salir')) cerrarSesion();
  if (e.target.closest('#btn-saltar')) $('#vista').focus();
  if (e.target.closest('#btn-menu')) alternarMenu(true);
  if (e.target.closest('#btn-menu-cerrar, #menu-fondo')) alternarMenu(false);
});
document.addEventListener('keydown', e => { if (e.key === 'Escape' && !$('.overlay')) alternarMenu(false); });
matchMedia('(min-width: 901px)').addEventListener('change', () => alternarMenu(false));
window.addEventListener('hashchange', () => { if (S.token && $('.app')) enrutar(); });
// Los formularios se envían con su botón (api); nunca recargan la página.
document.addEventListener('submit', e => e.preventDefault());

// Tarjeta del perfil en el menú: el admin la usa como selector; el facturador solo la ve.
function pintarPerfilLateral() {
  const caja = $('#perfil-lateral');
  const p = perfilActivo();
  if (!caja || !p) return;
  const lista = S.sesion.perfiles;
  const selector = esAdmin() && lista.length > 1;
  caja.innerHTML = `<div class="perfil-lateral${selector ? ' selector' : ''}">
    <span class="perfil-lateral-logo">${imgLogo(p)}</span>
    <span class="perfil-lateral-txt"><small>Facturas como</small><b title="${h(p.nombre)}">${h(p.nombre)}</b></span>
    ${selector ? `${ic('abajo', 'perfil-lateral-flecha')}<select id="sel-perfil" aria-label="Cambiar perfil de facturación">${lista.map(x => `<option value="${x.id}" ${x.id === p.id ? 'selected' : ''}>${h(x.nombre)}${x.ruc ? ' · ' + h(x.ruc) : ''}</option>`).join('')}</select>` : ''}
  </div>`;
  $('#sel-perfil')?.addEventListener('change', e => cambiarPerfil(e.target.value));
}

function actualizarAmbiente() {
  const b = $('#badge-ambiente');
  if (!b) return;
  const prod = perfilActivo()?.ambiente === '2';
  b.innerHTML = prod ? marcaEstado('ok', 'check', 'SRI en producción') : marcaEstado('warn', 'alerta', 'SRI en pruebas, sin validez');
}

// La acción principal de cada pantalla. "Nueva factura" ya está siempre en el menú.
const accionNueva = `<a class="btn btn-primario" href="#/nueva">${ic('mas')}<span class="txt">Nueva factura</span></a>`;
const accionBoton = (id, texto) => `<button class="btn btn-primario" type="button" id="${id}">${ic('mas')}<span class="txt">${texto}</span></button>`;
const ACCIONES = {
  panel: accionNueva,
  comprobantes: accionNueva,
  clientes: accionBoton('cl-nuevo', 'Nuevo cliente'),
  productos: accionBoton('pr-nuevo', 'Nuevo producto o servicio')
};

function enrutar() {
  const ruta = (location.hash.replace(/^#\//, '') || 'panel').split('?')[0];
  const r = RUTAS[ruta] ? ruta : 'panel';
  S.ruta = r;
  S.turno++;
  $$('.nav a').forEach(a => {
    a.classList.toggle('activo', a.dataset.ruta === r);
    if (a.dataset.ruta === r) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
  });
  $('#tb-titulo').textContent = tituloRuta(r);
  // Clientes, productos y configuración son comunes a todos los perfiles: ahí no se nombra ninguno.
  const compartido = ['clientes', 'productos'].includes(r) || (r === 'config' && esAdmin());
  $('#tb-contexto').textContent = compartido ? '' : perfilActivo()?.nombre || '';
  $('#tb-acciones').innerHTML = ACCIONES[r] || '';
  alternarMenu(false);
  $$('.toast.error').forEach(t => t.remove());
  document.title = `${tituloRuta(r)} · ${perfilActivo()?.nombre || PROYECTO.nombre}`;
  const v = $('#vista');
  v.innerHTML = '';
  RUTAS[r].vista(v);
  window.scrollTo(0, 0);
}

// ---------- Panel ----------
// Responde, en este orden: ¿hay algo que atender?, ¿cuánto va del mes?, ¿qué fue lo último?
function motivoPendiente(c) {
  if (c.estado === 'AUTORIZADO') return c.correo?.error || 'Ábrelo para reenviarlo.';
  if (c.estado === 'DEVUELTA' || c.estado === 'NO AUTORIZADO') return c.ultimoError || 'El SRI lo rechazó. Ábrelo para ver el motivo.';
  return c.ultimoError || 'Se reintenta solo cada 2 minutos.';
}

function tarjetaPendientes({ total, lista }) {
  if (!total) return `<section class="card"><div class="card-head"><h2>Por resolver</h2></div><p class="al-dia">${marcaEstado('ok', 'check', 'Nada pendiente')} No hay comprobantes atascados ni correos sin salir.</p></section>`;
  return `<section class="card"><div class="card-head"><h2>Por resolver</h2><b class="cuenta">${total}</b></div>
    <ul class="pendientes">${lista.map(c => `<li><button type="button" data-ver="${c.id}">
      <span class="pend-doc"><b class="mono">${h(c.numero)}</b><span>${h(c.cliente.razonSocial)}</span></span>
      <span class="pend-motivo">${c.estado === 'AUTORIZADO' ? marcaEstado('bad', 'alerta', 'Correo sin enviar') : badge(c.estado)}<small>${h(motivoPendiente(c))}</small></span>
    </button></li>`).join('')}</ul>
    ${total > lista.length ? `<p class="pend-mas mini">Se muestran ${lista.length} de ${total}. <a href="#/comprobantes">Ver todos los comprobantes</a></p>` : ''}</section>`;
}

function tarjetaPreparacion(ck) {
  const dias = ck.firmaVence ? Math.ceil((new Date(ck.firmaVence) - Date.now()) / 864e5) : null;
  const faltan = [
    !ck.emisor && ['Completa los datos del emisor', 'Falta el RUC, la razón social o la dirección.', '#/inicio?paso=datos'],
    !ck.firma && ['Sube la firma electrónica', 'Sin el certificado .p12 no se puede emitir.', '#/inicio?paso=firma'],
    ck.firma && dias !== null && dias <= 30 && [dias > 0 ? `La firma vence en ${dias} día${dias === 1 ? '' : 's'}` : 'La firma está vencida', 'Renuévala con tu entidad y sube el archivo nuevo.', '#/inicio?paso=firma'],
    !ck.smtp && ['Configura el correo de salida', 'Hasta entonces, el PDF y el XML no llegan solos al cliente.', '#/inicio?paso=correo'],
    ck.emisor && ck.firma && !ck.prueba && ck.ambiente !== '2' && ['Emite una factura de prueba', 'Confirma que tus datos y tu firma funcionan con el SRI.', '#/inicio?paso=prueba'],
    ck.ambiente !== '2' && ['Pasa a producción', 'Estás en pruebas: nada de lo que emitas tiene validez tributaria.', '#/inicio?paso=produccion']
  ].filter(Boolean);
  if (!faltan.length) return '';
  return `<section class="card"><div class="card-head"><h2>Te falta configurar</h2>${esAdmin() ? '<a href="#/inicio" class="enlace-sm">Seguir la guía</a>' : ''}</div>
    <ul class="faltantes">${faltan.map(([t, s, url]) => `<li><div><b>${t}</b><small>${s}</small></div>${esAdmin() ? `<a class="btn btn-sm" href="${url}" aria-label="Configurar: ${t}">Configurar</a>` : '<span class="mini">Pide al administrador</span>'}</li>`).join('')}</ul></section>`;
}

function talonDelMes(d) {
  const mes = new Date().toLocaleDateString('es-EC', { month: 'long', year: 'numeric', timeZone: 'America/Guayaquil' });
  const conVentas = d.meses.filter(m => m.total > 0);
  const max = Math.max(...d.meses.map(m => m.total), 1);
  const corto = k => new Date(k + '-15T12:00:00').toLocaleDateString('es-EC', { month: 'short' }).replace('.', '');
  // Con un solo mes no hay nada que comparar: las barras aparecen desde el segundo.
  const barras = conVentas.length < 2 ? '' : `<div class="corte"></div><h3>Ventas por mes</h3>
    <ul class="barras">${d.meses.map(m => `<li><span>${corto(m.mes)}</span><i style="--v:${Math.max(0, m.total / max * 100)}%"></i><b>${money(m.total)}</b></li>`).join('')}</ul>`;
  return `<section class="talon" aria-labelledby="t-mes"><div class="talon-lomo"></div><div class="talon-hoja">
    <h2 id="t-mes">Ventas netas de ${mes}</h2>
    <p class="talon-total">${money(d.ventasMes)}</p>
    <div class="corte"></div>
    <dl class="talon-lineas">
      <div><dt>Facturas autorizadas</dt><dd>${d.facturasMes}</dd></div>
      <div><dt>IVA incluido</dt><dd>${money(d.ivaMes)}</dd></div>
    </dl>
    <p class="mini">Con IVA, solo lo autorizado, menos las notas de crédito.</p>
    ${barras}
  </div></section>`;
}

async function vistaPanel(v) {
  const vigente = enPantalla();
  const cargar = async () => {
    v.innerHTML = cargando('el resumen');
    let d;
    try { d = await api('GET', '/api/panel'); } catch (e) { if (vigente()) mostrarFalla(v, 'el resumen', e, cargar); return; }
    if (!vigente()) return;
    v.innerHTML = `
      <div class="panel-arriba">
        <div class="pila">${tarjetaPendientes(d.porResolver)}${tarjetaPreparacion(d.checklist)}</div>
        ${talonDelMes(d)}
      </div>
      <section class="card">
        <div class="card-head"><h2>Últimos comprobantes</h2><a href="#/comprobantes" class="enlace-sm">Ver todos</a></div>
        ${d.recientes.length ? tablaComprobantes(d.recientes) : SIN_COMPROBANTES}
      </section>`;
    montarTablaComprobantes(v, cargar);
  };
  cargar();
}

const SIN_COMPROBANTES = vacio('docs', 'Aún no hay comprobantes', 'Aparecerán aquí cuando emitas tu primera factura.', '<a class="btn" href="#/nueva">Emitir la primera</a>');

function tablaComprobantes(lista, conPerfil) {
  const correo = c => c.correo?.enviado ? marcaEstado('ok', 'check', 'Enviado') : c.correo?.error ? marcaEstado('bad', 'alerta', 'Falló') : '<span class="estado gris">Sin enviar</span>';
  return `<div class="tabla-wrap"><table class="tabla apilable"><thead><tr><th scope="col">Comprobante</th>${conPerfil ? '<th scope="col">Perfil</th>' : ''}<th scope="col">Fecha</th><th scope="col">Cliente</th><th scope="col" class="num">Total</th><th scope="col">Estado</th><th scope="col">Correo</th></tr></thead><tbody>
    ${lista.map(c => `<tr class="clic" data-id="${c.id}">
      <td class="principal"><button type="button" class="enlace-doc" data-ver="${c.id}" aria-label="Abrir ${nombreTipo(c.tipo).toLowerCase()} ${h(c.numero)}"><span class="mono">${h(c.numero)}</span></button><small>${nombreTipo(c.tipo)}${c.ambiente !== '2' && perfilActivo()?.ambiente === '2' ? ' de prueba' : ''}</small></td>
      ${conPerfil ? `<td data-l="Perfil">${h(c.perfilNombre)}</td>` : ''}
      <td data-l="Fecha" class="corta">${fecha(c.fechaEmision)}</td>
      <td data-l="Cliente"><div>${h(c.cliente.razonSocial)}</div><div class="mini">${h(c.cliente.identificacion)}</div></td>
      <td data-l="Total" class="num">${c.tipo === '04' ? '−' : ''}${money(c.total)}</td>
      <td data-l="Estado">${badge(c.estado)}${c.ultimoError ? `<div class="mini">${h(c.ultimoError)}</div>` : ''}</td>
      <td data-l="Correo">${correo(c)}</td>
    </tr>`).join('')}
  </tbody></table></div>`;
}

// El número es un botón (teclado y lectores de pantalla); con el mouse sirve toda la fila.
function montarTablaComprobantes(v, alCambiar) {
  $$('[data-ver]', v).forEach(b => b.addEventListener('click', e => { e.stopPropagation(); verComprobante(b.dataset.ver, alCambiar); }));
  $$('tr[data-id]', v).forEach(tr => tr.addEventListener('click', () => $('[data-ver]', tr).click()));
}

const BORRADOR_KEY = K('borrador_factura');
let F = null;

function facturaNueva() {
  return {
    cliente: { tipoId: '05', identificacion: '', razonSocial: '', direccion: '', email: '', telefono: '' },
    items: [{ codigo: '', descripcion: '', cantidad: 1, precio: 0, descuento: 0, iva: '4', detalle: '' }],
    formaPago: '20', plazo: '', observaciones: ''
  };
}

function calcularLocal(items) {
  const tar = S.catalogos.tarifas;
  const lineas = items.map(i => {
    const t = tar.find(x => x.codigo === String(i.iva)) || tar[0];
    const bruto = r2(r6(i.cantidad) * r6(i.precio));
    const desc = Math.min(r2(i.descuento || 0), bruto);
    const base = r2(bruto - desc);
    return { ...i, base, tarifa: t.tarifa, desc, valido: String(i.descripcion || '').trim() && Number(i.cantidad) > 0 };
  });
  const val = lineas.filter(l => l.valido);
  const grupos = {};
  val.forEach(l => { grupos[l.iva] = grupos[l.iva] || { tarifa: l.tarifa, base: 0 }; grupos[l.iva].base = r2(grupos[l.iva].base + l.base); });
  const ivaDe = c => grupos[c] ? r2(grupos[c].base * grupos[c].tarifa / 100) : 0;
  const baseDe = c => grupos[c] ? grupos[c].base : 0;
  const subtotal = r2(val.reduce((s, l) => s + l.base, 0));
  const iva = r2(Object.keys(grupos).reduce((s, c) => s + ivaDe(c), 0));
  return {
    lineas,
    t: { s15: baseDe('4'), s5: baseDe('5'), s8: baseDe('8'), s0: baseDe('0'), no: baseDe('6'), ex: baseDe('7'), subtotal, descuento: r2(val.reduce((s, l) => s + l.desc, 0)), iva15: ivaDe('4'), iva5: ivaDe('5'), iva8: ivaDe('8'), iva, total: r2(subtotal + iva) }
  };
}

// Nombres cortos para la lista; el PDF y el XML llevan los oficiales del SRI.
const PAGO_CORTO = { '01': 'Efectivo', '20': 'Transferencia o cheque' };

async function vistaNueva(v) {
  const vigente = enPantalla();
  try { F = JSON.parse(leer(BORRADOR_KEY)) || facturaNueva(); } catch (_) { F = facturaNueva(); }
  v.innerHTML = cargando('el formulario');
  let sinCatalogo = '';
  const datos = await Promise.all([api('GET', '/api/clientes'), api('GET', '/api/productos')]).catch(e => { sinCatalogo = e.message; return [[], []]; });
  if (!vigente()) return;
  [S.clientes, S.productos] = datos;
  const pf = perfilActivo();
  const opt = (lista, sel, corto = {}) => lista.map(o => `<option value="${o.codigo}" ${String(sel) === o.codigo ? 'selected' : ''}>${h(corto[o.codigo] || o.nombre)}</option>`).join('');
  v.innerHTML = `
    ${pf.listo ? '' : `<div class="aviso warn aviso-pagina">${ic('alerta')}<span>El perfil <b>${h(pf.nombre)}</b> aún no puede emitir: ${esAdmin() ? `<a href="#/inicio">completa los datos del emisor y sube su firma</a>` : 'pide al administrador que complete el emisor y la firma'}. Mientras tanto puedes preparar la factura y ver la vista previa.</span></div>`}
    ${sinCatalogo ? `<div class="aviso bad aviso-pagina" role="alert">${ic('alerta')}<span>No se cargaron tus clientes ni tus productos, así que la búsqueda no los sugerirá. ${h(sinCatalogo)} <button class="enlace" type="button" id="btn-recatalogo">Reintentar</button></span></div>` : ''}
    <div class="factura-layout">
      <div class="pila">
        <section class="card card-pad">
          <div class="seccion-titulo"><h2><span class="paso">1</span>Cliente</h2>
            <div class="chips"><button class="chip" type="button" id="btn-cf">Consumidor final</button><button class="chip" type="button" id="btn-limpiar-cli">Limpiar</button></div>
          </div>
          <div class="form-grid obligatorios">
            <div class="campo c4"><label for="f-tipoId">Tipo de identificación</label><select class="input" id="f-tipoId">${opt(S.catalogos.tiposId, F.cliente.tipoId)}</select></div>
            <div class="campo c8 autocompletar"><label for="f-identificacion">Identificación o búsqueda</label><input class="input" id="f-identificacion" data-campo="identificacion" required value="${h(F.cliente.identificacion)}" placeholder="Cédula, RUC o nombre del cliente" autocomplete="off"><div class="sugerencias" id="sug-cli" hidden></div></div>
            <div class="campo c12"><label for="f-razonSocial">Razón social o nombres y apellidos</label><input class="input" id="f-razonSocial" data-campo="razonSocial" required value="${h(F.cliente.razonSocial)}"></div>
            <div class="campo c6"><label for="f-email">Correo electrónico</label><input class="input" id="f-email" type="email" multiple value="${h(F.cliente.email)}" placeholder="cliente@empresa.com"><span class="ayuda">Aquí llegarán el PDF y el XML. Separa varios con coma.</span></div>
            <div class="campo c6"><label for="f-telefono">Teléfono</label><input class="input" id="f-telefono" type="tel" value="${h(F.cliente.telefono)}"></div>
            <div class="campo c12"><label for="f-direccion">Dirección</label><input class="input" id="f-direccion" value="${h(F.cliente.direccion)}"></div>
            ${OBLIGATORIO}
          </div>
        </section>
        <section class="card card-pad">
          <div class="seccion-titulo"><h2><span class="paso">2</span>Detalle</h2></div>
          <div id="items"></div>
          <button class="btn agregar-linea" type="button" id="btn-add">${ic('mas')}Agregar línea</button>
        </section>
      </div>
      <aside class="talon resumen" aria-labelledby="t-pago"><div class="talon-lomo"></div><div class="talon-hoja">
        <div class="seccion-titulo"><h2 id="t-pago"><span class="paso">3</span>Pago y totales</h2></div>
        <div class="pila pila-sm">
          <div class="campo"><label for="f-formaPago">Forma de pago</label><select class="input" id="f-formaPago">${opt(S.catalogos.formasPago, F.formaPago, PAGO_CORTO)}</select></div>
          <div class="campo"><label for="f-plazo">Plazo de crédito (días)</label><input class="input" id="f-plazo" type="number" min="0" value="${h(F.plazo)}" placeholder="Contado"></div>
          <div class="campo"><label for="f-observaciones">Observaciones</label><textarea class="input" id="f-observaciones" placeholder="Aparecen en Información adicional">${h(F.observaciones)}</textarea></div>
        </div>
        <ul class="totales" id="totales"></ul>
        <div id="aviso-cf" role="status"></div>
        <div class="pila pila-sm emitir">
          <button class="btn btn-primario" id="btn-emitir" type="button">${ic('firma')}Firmar y enviar al SRI</button>
          <div class="emitir-fila"><button class="btn" id="btn-preview" type="button">${ic('ojo')}Vista previa PDF</button><button class="btn btn-fantasma btn-icono" id="btn-descartar" type="button" title="Descartar borrador" aria-label="Descartar borrador">${ic('basura')}</button></div>
        </div>
        <p class="mini resumen-pie">${h(pf.nombre)}, serie ${h(pf.serie)}. ${pf.ambiente === '2' ? 'Ambiente de producción.' : 'Ambiente de pruebas: sin validez tributaria.'}</p>
      </div></aside>
    </div>`;

  pintarItems();
  $('#btn-recatalogo')?.addEventListener('click', () => vistaNueva(v));

  const campos = ['tipoId', 'identificacion', 'razonSocial', 'email', 'telefono', 'direccion'];
  campos.forEach(k => $('#f-' + k).addEventListener('input', e => { F.cliente[k] = e.target.value; guardarBorrador(); if (k === 'tipoId') pintarTotales(); }));
  ['formaPago', 'plazo', 'observaciones'].forEach(k => $('#f-' + k).addEventListener('input', e => { F[k] = e.target.value; guardarBorrador(); }));

  $('#btn-cf').addEventListener('click', () => {
    Object.assign(F.cliente, { tipoId: '07', identificacion: '9999999999999', razonSocial: 'CONSUMIDOR FINAL', direccion: '', email: '', telefono: '' });
    rellenarCliente(); guardarBorrador(); pintarTotales();
  });
  $('#btn-limpiar-cli').addEventListener('click', () => { F.cliente = facturaNueva().cliente; rellenarCliente(); guardarBorrador(); pintarTotales(); });
  $('#btn-add').addEventListener('click', () => { F.items.push(facturaNueva().items[0]); pintarItems(); guardarBorrador(); $(`#it-desc-${F.items.length - 1}`).focus(); });
  $('#btn-descartar').addEventListener('click', async () => { if (await confirmar({ titulo: '¿Descartar este borrador?', texto: 'Se borran el cliente y las líneas que escribiste. Esto no se puede deshacer.', accion: 'Descartar borrador' })) { F = facturaNueva(); grabar(BORRADOR_KEY, null); vistaNueva(v); } });
  $('#btn-preview').addEventListener('click', async e => {
    if (!revisarLineas()) return;
    const b = e.currentTarget; ocupado(b, true, 'Generando…');
    try {
      const r = await api('POST', '/api/facturas/previsualizar', payloadFactura(), true);
      const url = URL.createObjectURL(await r.blob());
      window.open(url, '_blank');
      ocupado(b, false);
    } catch (err) { ocupado(b, false); mostrarError(err, v); }
  });
  $('#btn-emitir').addEventListener('click', emitir);

  autocompletar($('#f-identificacion'), $('#sug-cli'), q => {
    const t = q.toLowerCase();
    return S.clientes.filter(c => c.identificacion.includes(t) || c.razonSocial.toLowerCase().includes(t)).slice(0, 8)
      .map(c => ({ html: `<span>${h(c.razonSocial)}</span><small>${h(c.identificacion)}</small>`, valor: c }));
  }, c => { F.cliente = { tipoId: c.tipoId, identificacion: c.identificacion, razonSocial: c.razonSocial, direccion: c.direccion, email: c.email, telefono: c.telefono }; rellenarCliente(); guardarBorrador(); pintarTotales(); });
}

function rellenarCliente() {
  limpiarErrores($('#f-razonSocial')?.closest('.card'));
  ['tipoId', 'identificacion', 'razonSocial', 'email', 'telefono', 'direccion'].forEach(k => { const el = $('#f-' + k); if (el) el.value = F.cliente[k] || ''; });
}

function guardarBorrador() { grabar(BORRADOR_KEY, JSON.stringify(F)); }

const CORTO = { '4': '15%', '0': '0%', '5': '5%', '8': '8%', '6': 'No objeto', '7': 'Exento' };

// Cada línea ocupa dos filas: la descripción completa arriba y los números, con su etiqueta, debajo.
function pintarItems() {
  const caja = $('#items');
  const opt = sel => S.catalogos.tarifas.map(t => `<option value="${t.codigo}" ${String(sel) === t.codigo ? 'selected' : ''}>${h(CORTO[t.codigo] || t.nombre)}</option>`).join('');
  const numero = (i, k, nombre, valor, paso = 'any') => `<div class="campo"><label for="it-${k}-${i}">${nombre}</label><input class="input" id="it-${k}-${i}" data-k="${k}" data-campo="${k}" type="number" step="${paso}" min="0" inputmode="decimal" value="${valor}"></div>`;
  caja.innerHTML = F.items.map((it, i) => `<div class="linea" role="group" aria-label="Línea ${i + 1}" data-i="${i}">
    <div class="campo linea-desc autocompletar"><label for="it-desc-${i}">Descripción</label><input class="input" id="it-desc-${i}" data-k="descripcion" data-campo="descripcion" value="${h(it.descripcion)}" placeholder="Escribe o busca en tu catálogo" autocomplete="off"><div class="sugerencias" id="it-sug-${i}" hidden></div>${it.codigo ? `<span class="ayuda">Código ${h(it.codigo)}</span>` : ''}</div>
    <button class="btn btn-fantasma btn-icono btn-peligro linea-quitar" type="button" data-quitar title="Quitar línea" aria-label="Quitar línea ${i + 1}">${ic('x')}</button>
    <div class="linea-nums">
      ${numero(i, 'cantidad', 'Cantidad', it.cantidad)}
      ${numero(i, 'precio', 'Precio sin IVA', it.precio)}
      ${numero(i, 'descuento', 'Descuento $', it.descuento || 0, '0.01')}
      <div class="campo"><label for="it-iva-${i}">IVA</label><select class="input" id="it-iva-${i}" data-k="iva">${opt(it.iva)}</select></div>
      <div class="campo linea-total"><span>Total sin IVA</span><b data-total>$0,00</b></div>
    </div>
  </div>`).join('');
  $$('.linea', caja).forEach(fila => {
    const i = Number(fila.dataset.i);
    $$('[data-k]', fila).forEach(inp => inp.addEventListener('input', e => {
      F.items[i][e.target.dataset.k] = e.target.value;
      guardarBorrador(); pintarTotales();
    }));
    $('[data-quitar]', fila).addEventListener('click', () => {
      F.items.splice(i, 1);
      if (!F.items.length) F.items.push(facturaNueva().items[0]);
      pintarItems(); guardarBorrador();
      $(`#it-desc-${Math.min(i, F.items.length - 1)}`).focus();
    });
    autocompletar($('[data-k="descripcion"]', fila), $('.sugerencias', fila), q => {
      const t = q.toLowerCase();
      return S.productos.filter(p => p.descripcion.toLowerCase().includes(t) || p.codigo.toLowerCase().includes(t)).slice(0, 8)
        .map(p => ({ html: `<span>${h(p.descripcion)}<br><small>${h(p.codigo)}</small></span><small>${money(p.precio)}</small>`, valor: p }));
    }, p => {
      Object.assign(F.items[i], { codigo: p.codigo, descripcion: p.descripcion, precio: p.precio, iva: p.iva, unidad: p.unidad });
      pintarItems(); guardarBorrador();
      $(`#it-cantidad-${i}`).select();
    });
  });
  pintarTotales();
}

function pintarTotales() {
  if (!$('#totales')) return;
  const { lineas, t } = calcularLocal(F.items);
  $$('#items .linea').forEach((tr, i) => { const td = $('[data-total]', tr); if (td && lineas[i]) td.textContent = money(lineas[i].base); });
  const fila = (k, v, siempre) => (v || siempre) ? `<li><span>${k}</span><b>${money(v)}</b></li>` : '';
  $('#totales').innerHTML = fila('Subtotal 15%', t.s15, true) + fila('Subtotal 8%', t.s8) + fila('Subtotal 5%', t.s5) + fila('Subtotal 0%', t.s0, true) + fila('No objeto de IVA', t.no) + fila('Exento de IVA', t.ex) + fila('Descuento', t.descuento) + fila('Subtotal sin impuestos', t.subtotal, true) + fila('IVA 15%', t.iva15, true) + fila('IVA 8%', t.iva8) + fila('IVA 5%', t.iva5) + `<li class="gran"><span>Total</span><b>${money(t.total)}</b></li>`;
  const lim = S.catalogos.limiteConsumidorFinal;
  $('#aviso-cf').innerHTML = F.cliente.tipoId === '07' && t.total > lim ? `<div class="aviso bad espacio-arriba">${ic('alerta')}<span>Las facturas a consumidor final no pueden superar ${money(lim)}. Identifica al comprador.</span></div>` : '';
}

// El cálculo ignora las líneas sin descripción o sin cantidad. Una línea vacía del todo se puede
// ignorar; una a medio llenar no: la factura saldría por menos de lo que se ve en pantalla.
function revisarLineas() {
  limpiarErrores($('#items'));
  const usada = it => String(it.descripcion || '').trim() || Number(it.precio) > 0;
  const i = F.items.findIndex(it => usada(it) && !(String(it.descripcion || '').trim() && Number(it.cantidad) > 0));
  if (i < 0) return true;
  const sinTexto = !String(F.items[i].descripcion || '').trim();
  marcarCampo($(sinTexto ? `#it-desc-${i}` : `#it-cantidad-${i}`), sinTexto ? 'Escribe la descripción o quita esta línea.' : 'La cantidad debe ser mayor que cero.');
  return false;
}

function payloadFactura() {
  return { cliente: F.cliente, items: F.items, formaPago: F.formaPago, plazo: F.plazo, observaciones: F.observaciones };
}

async function emitir(e) {
  if (!revisarLineas()) return;
  const b = e.currentTarget;
  ocupado(b, true, 'Firmando y enviando…');
  try {
    const c = await api('POST', '/api/facturas', payloadFactura());
    grabar(BORRADOR_KEY, null);
    F = facturaNueva();
    resultadoEmision(c);
    if (S.ruta === 'nueva') vistaNueva($('#vista'));
    ocupado(b, false);
  } catch (err) {
    ocupado(b, false);
    mostrarError(err, S.ruta === 'nueva' && $('#vista'));
  }
}

function resultadoEmision(c) {
  const ok = c.estado === 'AUTORIZADO';
  const pend = ['FIRMADO', 'RECIBIDA', 'EN PROCESO'].includes(c.estado);
  const doc = nombreTipo(c.tipo);
  const correo = c.correo?.enviado ? ` Se envió a <b>${h(c.correo.destinatarios.join(', '))}</b>.` : c.correo?.error ? ` El correo no salió: ${h(c.correo.error)}` : ' No se envió por correo: abre el PDF para entregarla tú.';
  modal({
    titulo: ok ? `${doc} autorizada` : pend ? `${doc} en proceso` : `El SRI devolvió la ${doc.toLowerCase()}`,
    cuerpo: `
      <div class="aviso ${ok ? 'ok' : pend ? 'warn' : 'bad'}">${ic(ok ? 'check' : 'alerta')}<span>${ok
        ? `La ${doc.toLowerCase()} <b>${h(c.numero)}</b> fue autorizada ${c.ambiente === '2' ? 'por el SRI' : 'en el ambiente de pruebas del SRI: no tiene validez tributaria'}.${correo}`
        : pend ? `La ${doc.toLowerCase()} <b>${h(c.numero)}</b> está firmada y ${c.estado === 'FIRMADO' ? 'pendiente de envío' : 'en proceso de autorización'}. Se reintenta solo cada 2 minutos.${c.ultimoError ? `<br><small>${h(c.ultimoError)}</small>` : ''}`
        : `Revisa los mensajes del SRI, corrige y reintenta desde Comprobantes.`}</span></div>
      ${mensajesSRI(c.mensajes)}
      <h3 class="sub">Clave de acceso</h3><div class="clave">${h(c.claveAcceso)}</div>`,
    pie: `<button class="btn" data-cerrar>Cerrar</button><button class="btn" id="r-ver">${ic('docs')}Ver detalle</button><button class="btn btn-primario" id="r-pdf">${ic('bajar')}Abrir PDF</button>`,
    alAbrir: (el, cerrar) => {
      $('#r-pdf', el).addEventListener('click', () => abrirConToken(`/api/comprobantes/${c.id}/pdf`));
      $('#r-ver', el).addEventListener('click', () => { cerrar(); location.hash = '#/comprobantes'; setTimeout(() => verComprobante(c.id), 300); });
    }
  });
}

function mensajesSRI(lista) {
  if (!lista?.length) return '';
  return `<h3 class="sub">Mensajes del SRI</h3>` + lista.map(m => `<div class="aviso ${m.tipo === 'ERROR' ? 'bad' : 'info'} aviso-sri">${ic(m.tipo === 'ERROR' ? 'alerta' : 'info')}<span><b>${h(m.identificador)} · ${h(m.mensaje)}</b>${m.informacionAdicional ? `<br>${h(m.informacionAdicional)}` : ''}</span></div>`).join('');
}

// Lista de sugerencias manejable con flechas, Enter y Escape (patrón combobox de ARIA).
function autocompletar(input, caja, buscar, elegir) {
  let sel = -1, res = [];
  const idOpcion = i => `${caja.id}-${i}`;
  caja.setAttribute('role', 'listbox');
  caja.setAttribute('aria-label', 'Sugerencias');
  for (const [k, x] of [['role', 'combobox'], ['aria-autocomplete', 'list'], ['aria-controls', caja.id], ['aria-expanded', 'false']]) input.setAttribute(k, x);
  const cerrar = () => { caja.hidden = true; sel = -1; input.setAttribute('aria-expanded', 'false'); input.removeAttribute('aria-activedescendant'); };
  const pintar = () => {
    if (!res.length) return cerrar();
    caja.innerHTML = res.map((r, i) => `<div role="option" id="${idOpcion(i)}" aria-selected="${i === sel}" data-i="${i}">${r.html}</div>`).join('');
    caja.hidden = false;
    input.setAttribute('aria-expanded', 'true');
    if (sel >= 0) { input.setAttribute('aria-activedescendant', idOpcion(sel)); $(`#${idOpcion(sel)}`).scrollIntoView({ block: 'nearest' }); }
    else input.removeAttribute('aria-activedescendant');
  };
  input.addEventListener('input', () => {
    const q = input.value.trim();
    res = q.length >= 2 ? buscar(q) : [];
    sel = -1; pintar();
  });
  input.addEventListener('keydown', e => {
    if (caja.hidden) return;
    if (e.key === 'ArrowDown') { sel = Math.min(sel + 1, res.length - 1); pintar(); e.preventDefault(); }
    if (e.key === 'ArrowUp') { sel = Math.max(sel - 1, 0); pintar(); e.preventDefault(); }
    if (e.key === 'Enter' && sel >= 0) { e.preventDefault(); const x = res[sel].valor; cerrar(); elegir(x); }
    if (e.key === 'Escape') { e.preventDefault(); cerrar(); }
  });
  caja.addEventListener('mousedown', e => {
    const b = e.target.closest('[data-i]');
    if (b) { e.preventDefault(); const x = res[Number(b.dataset.i)].valor; cerrar(); elegir(x); }
  });
  input.addEventListener('blur', () => setTimeout(cerrar, 120));
}

function vistaComprobantes(v) {
  const q = parametros();
  v.innerHTML = `<div class="card">
    <div class="filtros">
      <div class="campo buscar"><label for="fc-q">Buscar</label><input class="input" type="search" id="fc-q" placeholder="Número, cliente, RUC o clave de acceso" value="${h(q.get('q') || '')}"></div>
      <div class="filtros-fila">
        <div class="campo"><label for="fc-tipo">Tipo</label><select class="input" id="fc-tipo"><option value="">Todos</option><option value="01">Facturas</option><option value="04">Notas de crédito</option></select></div>
        <div class="campo"><label for="fc-estado">Estado</label><select class="input" id="fc-estado"><option value="">Todos</option>${Object.entries(ESTADOS).map(([k, e]) => `<option value="${k}">${e[2]}</option>`).join('')}</select></div>
        <div class="campo"><label for="fc-desde">Desde</label><input class="input" type="date" id="fc-desde" max="${hoyISO()}"></div>
        <div class="campo"><label for="fc-hasta">Hasta</label><input class="input" type="date" id="fc-hasta" max="${hoyISO()}"></div>
        ${esAdmin() && S.sesion.perfiles.length > 1 ? `<div class="campo"><label for="fc-perfil">Perfil</label><select class="input" id="fc-perfil"><option value="">${h(perfilActivo().nombre)}</option><option value="1">Todos los perfiles</option></select></div>` : ''}
      </div>
    </div>
    <div id="lista-comp"></div>
  </div>`;
  const caja = $('#lista-comp');
  const val = id => $(id)?.value || '';
  const filtros = ['#fc-q', '#fc-tipo', '#fc-estado', '#fc-desde', '#fc-hasta'];
  const cargar = listado({
    caja, que: 'los comprobantes', vacia: SIN_COMPROBANTES,
    pedir: () => api('GET', '/api/comprobantes?' + new URLSearchParams({ q: val('#fc-q'), tipo: val('#fc-tipo'), estado: val('#fc-estado'), desde: val('#fc-desde'), hasta: val('#fc-hasta'), todos: val('#fc-perfil') })),
    filtrada: () => filtros.some(val),
    quitarFiltros: () => { filtros.forEach(f => { $(f).value = ''; }); $('#fc-q').focus(); },
    pintar: (lista, recargar) => {
      const tot = lista.filter(c => c.estado === 'AUTORIZADO').reduce((s, c) => s + (c.tipo === '04' ? -c.total : c.total), 0);
      caja.innerHTML = tablaComprobantes(lista, val('#fc-perfil') === '1') + `<div class="tabla-pie mini"><span>${lista.length} comprobante${lista.length === 1 ? '' : 's'}</span><span>Neto autorizado: <b>${money(tot)}</b></span></div>`;
      montarTablaComprobantes(caja, recargar);
    }
  });
  let t;
  $$('.filtros input, .filtros select', v).forEach(el => el.addEventListener('input', () => { clearTimeout(t); t = setTimeout(cargar, 220); }));
  cargar();
}

async function verComprobante(id, alCambiar) {
  let c;
  try { c = await api('GET', '/api/comprobantes/' + id); } catch (e) { return toast(e.message, 'error'); }
  const t = c.calc.totales;
  const aut = c.estado === 'AUTORIZADO';
  const reintentable = ['FIRMADO', 'RECIBIDA', 'EN PROCESO', 'DEVUELTA', 'NO AUTORIZADO'].includes(c.estado);
  const m = modal({
    drawer: true,
    titulo: `${nombreTipo(c.tipo)} <span class="mono tenue">${h(c.numero)}</span>`,
    cuerpo: `
      <div class="det-cabeza">${badge(c.estado)}<span class="monto-grande">${money(t.total)}</span></div>
      ${c.ultimoError ? `<div class="aviso warn aviso-pagina">${ic('alerta')}<span>${h(c.ultimoError)}</span></div>` : ''}
      <div class="acciones">
        <button class="btn btn-sm btn-primario" data-a="pdf">${ic('bajar')}PDF (RIDE)</button>
        ${c.xmlFirmado ? `<button class="btn btn-sm" data-a="xml">${ic('bajar')}XML${aut ? ' autorizado' : ' firmado'}</button>` : ''}
        ${aut ? `<button class="btn btn-sm" data-a="correo">${ic('correo')}${c.correo?.enviado ? 'Reenviar' : 'Enviar'} correo</button><button class="btn btn-sm btn-fantasma" data-a="vista">${ic('ojo')}Ver correo</button>` : ''}
        ${reintentable ? `<button class="btn btn-sm" data-a="reintentar">${ic('recargar')}${['DEVUELTA', 'NO AUTORIZADO'].includes(c.estado) ? 'Refirmar y reenviar' : 'Consultar SRI'}</button>` : ''}
        ${aut && c.tipo === '01' ? `<button class="btn btn-sm" data-a="nc">${ic('nc')}Nota de crédito</button>` : ''}
      </div>
      <dl class="det-grid">
        <div><dt>Perfil</dt><dd>${h(c.perfilNombre || '')}</dd></div>
        <div><dt>Emisor</dt><dd>${h(c.emisor.razonSocial)}<br><span class="mini mono">${h(c.emisor.ruc)}</span></dd></div>
        <div><dt>Cliente</dt><dd>${h(c.cliente.razonSocial)}</dd></div>
        <div><dt>Identificación</dt><dd class="mono">${h(c.cliente.identificacion)}</dd></div>
        <div><dt>Fecha de emisión</dt><dd>${fecha(c.fechaEmision)}</dd></div>
        <div><dt>Autorización</dt><dd>${aut ? h(c.fechaAutorizacionTexto || '') : 'Pendiente'}</dd></div>
        <div><dt>Correo</dt><dd>${c.correo?.enviado ? `Enviado a ${h(c.correo.destinatarios.join(', '))}<br><span class="mini">${fechaHora(c.correo.fecha)}</span>` : c.correo?.error ? `<span style="color:var(--bad)">${h(c.correo.error)}</span>` : h(c.cliente.email || 'Sin correo')}</dd></div>
        <div><dt>Ambiente</dt><dd>${c.ambiente === '2' ? 'Producción' : 'Pruebas'}</dd></div>
        ${c.docModificado ? `<div><dt>Factura modificada</dt><dd class="mono">${h(c.docModificado.numero)}</dd></div><div><dt>Motivo</dt><dd>${h(c.motivo)}</dd></div>` : ''}
      </dl>
      <h3 class="sub">Clave de acceso</h3><div class="clave">${h(c.claveAcceso)}</div>
      ${mensajesSRI(c.mensajes)}
      <h3 class="sub">Detalle</h3>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th scope="col">Descripción</th><th scope="col" class="num">Cantidad</th><th scope="col" class="num">Total</th></tr></thead><tbody>
        ${c.calc.items.map(i => `<tr><td>${h(i.descripcion)}<div class="mini">${h(i.codigo)} · ${h(i.ivaNombre)}</div></td><td class="num">${r6(i.cantidad)}</td><td class="num">${money(i.base)}</td></tr>`).join('')}
        <tr><td class="tenue">Subtotal</td><td></td><td class="num">${money(t.subtotal)}</td></tr>
        <tr><td class="tenue">IVA</td><td></td><td class="num">${money(t.iva)}</td></tr>
      </tbody></table></div>
      ${c.notasCredito?.length ? `<h3 class="sub">Notas de crédito</h3>${c.notasCredito.map(n => `<div class="det-nota"><span class="mono">${h(n.numero)}</span>${badge(n.estado)}<span>−${money(n.total)}</span></div>`).join('')}` : ''}
      <h3 class="sub">Historial</h3>
      <ul class="timeline">${(c.historial || []).slice().reverse().map(e => `<li><b>${h(e.evento)}</b>${e.detalle ? ` <span class="tenue">· ${h(e.detalle)}</span>` : ''}<small>${fechaHora(e.fecha)}</small></li>`).join('')}</ul>`,
    alAbrir: (el, cerrar) => {
      el.addEventListener('click', async ev => {
        const b = ev.target.closest('[data-a]');
        if (!b) return;
        const a = b.dataset.a;
        if (a === 'pdf') return abrirConToken(`/api/comprobantes/${c.id}/pdf`);
        if (a === 'xml') return abrirConToken(`/api/comprobantes/${c.id}/xml`);
        if (a === 'vista') return abrirConToken(`/api/comprobantes/${c.id}/correo-vista`);
        if (a === 'nc') { cerrar(); return modalNotaCredito(c, alCambiar); }
        if (a === 'correo') {
          const para = await pedirCorreo({ titulo: 'Enviar por correo', etiqueta: 'Para', ayuda: 'Recibirá el PDF y el XML. Separa varios con coma.', valor: c.correo?.destinatarios?.join(', ') || c.cliente.email || '', accion: 'Enviar' });
          if (para === null) return;
          ocupado(b, true, 'Enviando…');
          try { await api('POST', `/api/comprobantes/${c.id}/correo`, { para }); toast('Correo enviado correctamente.', 'ok'); cerrar(); verComprobante(c.id, alCambiar); alCambiar?.(); }
          catch (e) { toast(e.message, 'error'); ocupado(b, false); }
        }
        if (a === 'reintentar') {
          ocupado(b, true, 'Consultando…');
          try { const r = await api('POST', `/api/comprobantes/${c.id}/reintentar`); toast(`Estado: ${r.estado}`, r.estado === 'AUTORIZADO' ? 'ok' : ''); cerrar(); verComprobante(c.id, alCambiar); alCambiar?.(); }
          catch (e) { toast(e.message, 'error'); ocupado(b, false); }
        }
      });
    }
  });
  return m;
}

function modalNotaCredito(fac, alCambiar) {
  modal({
    titulo: `Nota de crédito sobre ${h(fac.numero)}`,
    ancho: true,
    cuerpo: `
      <div class="aviso info aviso-pagina">${ic('info')}<span>Marca los ítems que se devuelven o anulan y ajusta la cantidad. Para anular toda la factura, deja todo marcado.</span></div>
      <div class="tabla-wrap"><table class="tabla"><thead><tr><th scope="col"><span class="oculto">Incluir</span></th><th scope="col">Descripción</th><th scope="col" class="num">Precio</th><th scope="col" class="num nc-cant">Cantidad a acreditar</th></tr></thead><tbody>
      ${fac.calc.items.map((i, k) => `<tr><td class="nc-marca"><label><input type="checkbox" checked data-k="${k}"><span class="oculto">Incluir ${h(i.descripcion)}</span></label></td><td>${h(i.descripcion)}</td><td class="num">${money(i.precio)}</td><td class="num"><input class="input" type="number" step="any" min="0" max="${i.cantidad}" value="${i.cantidad}" data-q="${k}" aria-label="Cantidad a acreditar de ${h(i.descripcion)}, facturada: ${r6(i.cantidad)}"><small class="mini">de ${r6(i.cantidad)}</small></td></tr>`).join('')}
      </tbody></table></div>
      <div class="obligatorios"><div class="campo espacio-arriba"><label for="nc-motivo">Motivo</label><input class="input" id="nc-motivo" name="motivo" required placeholder="Ej.: Devolución de mercadería, error en el precio, anulación de la venta"></div></div>${OBLIGATORIO}`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn btn-primario" id="nc-emitir">${ic('firma')}Emitir nota de crédito</button>`,
    alAbrir: (el, cerrar) => {
      $('#nc-emitir', el).addEventListener('click', async e => {
        const items = $$('[data-k]', el).filter(x => x.checked).map(x => ({ indice: Number(x.dataset.k), cantidad: Number($(`[data-q="${x.dataset.k}"]`, el).value) }));
        const b = e.currentTarget; ocupado(b, true, 'Firmando y enviando…');
        try {
          const nc = await api('POST', '/api/notas-credito', { facturaId: fac.id, items, motivo: $('#nc-motivo', el).value });
          cerrar(); resultadoEmision(nc); alCambiar?.();
        } catch (err) { ocupado(b, false); mostrarError(err, el); }
      });
    }
  });
}

// Clientes y productos comparten la misma pantalla: buscador, lista, editar y eliminar.
function vistaCatalogo(v, { url, que, uno, ejemplo, nuevo, vacia, cabeceras, fila, nombre, formulario }) {
  v.innerHTML = `<div class="card"><div class="filtros"><div class="campo buscar"><label for="cat-q">Buscar</label><input class="input" type="search" id="cat-q" placeholder="${ejemplo}"></div></div><div id="cat-lista"></div></div>`;
  const caja = $('#cat-lista'), q = $('#cat-q');
  const cargar = listado({
    caja, que, vacia,
    pedir: () => api('GET', `${url}?q=${encodeURIComponent(q.value)}`),
    filtrada: () => q.value.trim(),
    quitarFiltros: () => { q.value = ''; q.focus(); },
    pintar: lista => {
      caja.innerHTML = `<div class="tabla-wrap"><table class="tabla apilable"><thead><tr>${cabeceras}<th scope="col"><span class="oculto">Acciones</span></th></tr></thead><tbody>
        ${lista.map(x => `<tr>${fila(x)}<td class="acciones-fila"><button class="btn btn-fantasma btn-icono" type="button" data-ed="${x.id}" title="Editar" aria-label="Editar ${h(nombre(x))}">${ic('editar')}</button>${esAdmin() ? `<button class="btn btn-fantasma btn-icono btn-peligro" type="button" data-del="${x.id}" title="Eliminar" aria-label="Eliminar ${h(nombre(x))}">${ic('basura')}</button>` : ''}</td></tr>`).join('')}
      </tbody></table></div>`;
      const de = id => lista.find(x => x.id === id);
      $$('[data-ed]', caja).forEach(b => b.addEventListener('click', () => formulario(de(b.dataset.ed), cargar)));
      $$('[data-del]', caja).forEach(b => b.addEventListener('click', async () => {
        if (!await confirmar({ titulo: `¿Eliminar ${uno}?`, texto: `Se borra "${nombre(de(b.dataset.del))}" de tu lista. Los comprobantes ya emitidos no cambian.`, accion: 'Eliminar' })) return;
        try { await api('DELETE', `${url}/${b.dataset.del}`); cargar(); q.focus(); } catch (e) { toast(e.message, 'error'); }
      }));
    }
  });
  $(nuevo).addEventListener('click', () => formulario(null, cargar));
  let t; q.addEventListener('input', () => { clearTimeout(t); t = setTimeout(cargar, 200); });
  cargar();
}

function vistaClientes(v) {
  const tipo = c => S.catalogos.tiposId.find(t => t.codigo === c)?.nombre || c;
  vistaCatalogo(v, {
    url: '/api/clientes', que: 'los clientes', uno: 'el cliente', ejemplo: 'Nombre, cédula, RUC o correo', nuevo: '#cl-nuevo',
    vacia: vacio('clientes', 'Aún no hay clientes', 'Se guardan solos al facturar. También puedes crearlos con el botón Nuevo cliente.'),
    cabeceras: '<th scope="col">Cliente</th><th scope="col">Identificación</th><th scope="col">Correo</th><th scope="col">Teléfono</th>',
    nombre: c => c.razonSocial, formulario: formCliente,
    fila: c => `<td class="principal"><b>${h(c.razonSocial)}</b><small>${h(c.direccion)}</small></td><td data-l="${h(tipo(c.tipoId))}"><span class="mini solo-ancho">${h(tipo(c.tipoId))}</span><div class="mono">${h(c.identificacion)}</div></td><td data-l="Correo">${h(c.email)}</td><td data-l="Teléfono">${h(c.telefono)}</td>`
  });
}

function formCliente(c, alGuardar) {
  c = c || { tipoId: '05' };
  const opt = S.catalogos.tiposId.filter(t => t.codigo !== '07').map(t => `<option value="${t.codigo}" ${c.tipoId === t.codigo ? 'selected' : ''}>${t.nombre}</option>`).join('');
  modal({
    titulo: c.id ? 'Editar cliente' : 'Nuevo cliente',
    cuerpo: `<form id="form-cli" novalidate class="form-grid obligatorios">
      <div class="campo c5"><label for="c-tipoId">Tipo</label><select class="input" id="c-tipoId" name="tipoId">${opt}</select></div>
      <div class="campo c7"><label for="c-identificacion">Identificación</label><input class="input" id="c-identificacion" name="identificacion" value="${h(c.identificacion)}" required></div>
      <div class="campo c12"><label for="c-razonSocial">Razón social o nombres</label><input class="input" id="c-razonSocial" name="razonSocial" value="${h(c.razonSocial)}" required></div>
      <div class="campo c7"><label for="c-email">Correo electrónico</label><input class="input" id="c-email" name="email" type="email" value="${h(c.email)}"></div>
      <div class="campo c5"><label for="c-telefono">Teléfono</label><input class="input" id="c-telefono" name="telefono" value="${h(c.telefono)}"></div>
      <div class="campo c12"><label for="c-direccion">Dirección</label><input class="input" id="c-direccion" name="direccion" value="${h(c.direccion)}"></div>
      ${OBLIGATORIO}
    </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn btn-primario" type="submit" form="form-cli" id="cli-guardar">Guardar</button>`,
    alAbrir: (el, cerrar) => $('#cli-guardar', el).addEventListener('click', async () => {
      const d = Object.fromEntries(new FormData($('#form-cli', el)));
      try { await api(c.id ? 'PUT' : 'POST', '/api/clientes' + (c.id ? '/' + c.id : ''), d); toast('Cliente guardado.', 'ok'); cerrar(); alGuardar(); }
      catch (e) { mostrarError(e, el); }
    })
  });
}

function vistaProductos(v) {
  const tarifa = c => S.catalogos.tarifas.find(t => t.codigo === c)?.nombre || c;
  vistaCatalogo(v, {
    url: '/api/productos', que: 'los productos y servicios', uno: 'el producto o servicio', ejemplo: 'Código o descripción', nuevo: '#pr-nuevo',
    vacia: vacio('productos', 'Tu catálogo está vacío', 'Lo que agregues aquí se podrá buscar al escribir la factura, con su precio y su IVA.'),
    cabeceras: '<th scope="col">Descripción</th><th scope="col">Código</th><th scope="col">Tipo</th><th scope="col">IVA</th><th scope="col" class="num">Precio sin IVA</th>',
    nombre: p => p.descripcion, formulario: formProducto,
    fila: p => `<td class="principal"><b>${h(p.descripcion)}</b><small>${h(p.unidad)}</small></td><td data-l="Código" class="mono">${h(p.codigo)}</td><td data-l="Tipo">${p.tipo === 'bien' ? 'Bien' : 'Servicio'}</td><td data-l="IVA">${h(tarifa(p.iva))}</td><td data-l="Precio sin IVA" class="num">${money(p.precio)}</td>`
  });
}

function formProducto(p, alGuardar) {
  p = p || { iva: '4', tipo: 'servicio', precio: '' };
  const opt = S.catalogos.tarifas.map(t => `<option value="${t.codigo}" ${p.iva === t.codigo ? 'selected' : ''}>${t.nombre}</option>`).join('');
  modal({
    titulo: p.id ? 'Editar producto o servicio' : 'Nuevo producto o servicio',
    cuerpo: `<form id="form-pr" novalidate class="form-grid obligatorios">
      <div class="campo c4"><label for="c-codigo">Código</label><input class="input" id="c-codigo" name="codigo" value="${h(p.codigo)}" required></div>
      <div class="campo c8"><label for="c-descripcion">Descripción</label><input class="input" id="c-descripcion" name="descripcion" value="${h(p.descripcion)}" required></div>
      <div class="campo c4"><label for="c-precio">Precio unitario (sin IVA)</label><input class="input" id="c-precio" name="precio" type="number" step="any" min="0" value="${h(p.precio)}"></div>
      <div class="campo c4"><label for="c-iva">IVA</label><select class="input" id="c-iva" name="iva">${opt}</select></div>
      <div class="campo c4"><label for="c-tipo">Tipo</label><select class="input" id="c-tipo" name="tipo"><option value="servicio" ${p.tipo !== 'bien' ? 'selected' : ''}>Servicio</option><option value="bien" ${p.tipo === 'bien' ? 'selected' : ''}>Bien</option></select></div>
      <div class="campo c12"><label for="c-unidad">Unidad de medida (opcional)</label><input class="input" id="c-unidad" name="unidad" value="${h(p.unidad)}" placeholder="Hora, mes, unidad…"></div>
      ${OBLIGATORIO}
    </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn btn-primario" type="submit" form="form-pr" id="pr-guardar">Guardar</button>`,
    alAbrir: (el, cerrar) => $('#pr-guardar', el).addEventListener('click', async () => {
      const d = Object.fromEntries(new FormData($('#form-pr', el)));
      try { await api(p.id ? 'PUT' : 'POST', '/api/productos' + (p.id ? '/' + p.id : ''), d); toast('Guardado.', 'ok'); cerrar(); alGuardar(); }
      catch (e) { mostrarError(e, el); }
    })
  });
}

// Valores de cada proveedor. {dominio} se reemplaza por el del usuario SMTP que escribas.
const PRESETS_SMTP = {
  hostinger: { nombre: 'Hostinger', host: 'smtp.hostinger.com', port: 465, secure: true, nota: 'Hostinger Email: el usuario es el correo completo y la contraseña es la del buzón, que se crea en hPanel, sección Correos.' },
  workspace: { nombre: 'Google Workspace o Gmail', host: 'smtp.gmail.com', port: 465, secure: true, nota: 'Google Workspace o Gmail: activa la verificación en 2 pasos y crea una contraseña de aplicación.' },
  m365: { nombre: 'Microsoft 365', host: 'smtp.office365.com', port: 587, secure: false, nota: 'Microsoft 365: habilita "SMTP autenticado" para el buzón en el centro de administración.' },
  zoho: { nombre: 'Zoho', host: 'smtp.zoho.com', port: 465, secure: true, nota: 'Zoho Mail: usa smtppro.zoho.com si tu cuenta es de pago con dominio propio.' },
  ses: { nombre: 'Amazon SES', host: 'email-smtp.us-east-1.amazonaws.com', port: 465, secure: true, nota: 'Amazon SES: verifica tu dominio, usa las credenciales SMTP (no las de la consola) y cambia la región del servidor si no es us-east-1.' },
  brevo: { nombre: 'Brevo', host: 'smtp-relay.brevo.com', port: 587, secure: false, nota: 'Brevo: usa tu usuario SMTP y la clave SMTP que se genera en su panel.' },
  cpanel: { nombre: 'cPanel', host: 'mail.{dominio}', port: 465, secure: true, nota: 'Hosting con cPanel: el servidor suele ser mail. seguido de tu dominio, y el usuario es el correo completo creado en el hosting.' }
};

const chipsSmtp = () => `<p class="rotulo" id="sm-prov">Rellenar con los datos de:</p>
      <div class="chips" role="group" aria-labelledby="sm-prov">${Object.entries(PRESETS_SMTP).map(([k, x]) => `<button class="chip" data-preset="${k}" type="button" aria-pressed="false">${x.nombre}</button>`).join('')}</div>
      <div id="nota-preset" role="status"></div>`;

function enlazarPresets(caja, f) {
  const ponerServidor = pr => {
    const dominio = (f.user.value.split('@')[1] || '').trim();
    f.host.value = pr.host.includes('{dominio}') ? (dominio ? pr.host.replace('{dominio}', dominio) : '') : pr.host;
  };
  let elegido = null;
  $$('[data-preset]', caja).forEach(b => b.addEventListener('click', () => {
    elegido = PRESETS_SMTP[b.dataset.preset];
    ponerServidor(elegido);
    f.port.value = elegido.port;
    if (f.secure) f.secure.checked = elegido.secure;
    $$('[data-preset]', caja).forEach(x => { x.classList.toggle('activo', x === b); x.setAttribute('aria-pressed', String(x === b)); });
    $('#nota-preset').innerHTML = `<div class="aviso info">${ic('info')}<span>${h(elegido.nota)}</span></div>`;
  }));
  // cPanel depende del dominio del usuario, que puede escribirse después de elegirlo.
  f.user.addEventListener('change', () => { if (elegido?.host.includes('{dominio}') && !f.host.value) ponerServidor(elegido); });
}

// ================= Guía de inicio =================
// Lleva de la instalación a la primera factura real, un paso por pantalla. No guarda su propio avance:
// lo deduce de lo que ya está configurado, así que se puede dejar a medias y retomarla desde el panel.
const PASOS = {
  marca: 'Tu marca',
  datos: 'Datos del RUC',
  firma: 'Firma electrónica',
  correo: 'Correo de salida',
  prueba: 'Factura de prueba',
  produccion: 'Producción'
};
const SIN_CORREO = K('guia_sin_correo');
let enfocarPaso = false;

function irAPaso(paso) {
  enfocarPaso = true;
  const destino = `#/inicio?paso=${paso}`;
  if (location.hash === destino) enrutar(); else location.hash = destino;
}
// Al guardar se pasa a lo primero que falte después de este paso; si no queda nada, al cierre.
function siguientePaso(actual, hechos) {
  const claves = Object.keys(PASOS);
  irAPaso(claves.slice(claves.indexOf(actual) + 1).find(k => !hechos[k]) || claves.find(k => k !== actual && !hechos[k]) || 'listo');
}

async function vistaInicio(v) {
  if (!esAdmin()) { location.replace('#/panel'); return; }
  const vigente = enPantalla();
  v.innerHTML = cargando('la guía');
  let p, ck, smtp;
  try {
    const [perfil, panel, config] = await Promise.all([api('GET', `/api/perfiles/${S.perfilId}`), api('GET', '/api/panel'), api('GET', '/api/config')]);
    p = perfil; ck = panel.checklist; smtp = config.smtp;
  } catch (e) { if (vigente()) mostrarFalla(v, 'la guía', e, () => vistaInicio(v)); return; }
  if (!vigente()) return;

  const enProduccion = ck.ambiente === '2';
  const hechos = {
    marca: p.tieneLogo || !!p.colores.primario || p.nombre !== 'Mi negocio',
    datos: ck.emisor,
    firma: ck.firma && !(new Date(ck.firmaVence) < new Date()),
    correo: ck.smtp || leer(SIN_CORREO) === '1',
    prueba: ck.prueba || enProduccion,
    produccion: enProduccion
  };
  const claves = Object.keys(PASOS);
  const pedido = parametros().get('paso');
  const paso = PASOS[pedido] || pedido === 'listo' ? pedido : claves.find(k => !hechos[k]) || 'listo';
  const n = claves.indexOf(paso);

  v.innerHTML = `<div class="inicio">
    <nav class="inicio-pasos" aria-label="Pasos de la guía"><ol>${claves.map((k, i) => `<li><a href="#/inicio?paso=${k}"${k === paso ? ' class="activo" aria-current="step"' : ''}>
      <span class="paso${hechos[k] ? ' hecho' : ''}">${hechos[k] ? ic('check') : i + 1}</span>
      <span class="inicio-nombre">${PASOS[k]}${k === 'correo' ? '<small>Opcional</small>' : ''}</span>${hechos[k] ? '<span class="oculto">, completado</span>' : ''}</a></li>`).join('')}</ol></nav>
    <section class="talon inicio-hoja" aria-labelledby="in-titulo"><div class="talon-lomo"></div><div class="talon-hoja">
      <div class="inicio-cabeza"><h2 id="in-titulo" tabindex="-1">${paso === 'listo' ? 'Todo listo para facturar' : PASOS[paso]}</h2>${n < 0 ? '' : `<span class="mini">Paso ${n + 1} de ${claves.length}</span>`}</div>
      <div id="in-cuerpo"></div>
    </div></section>
  </div>`;
  $('.inicio-pasos').addEventListener('click', e => { if (e.target.closest('a')) enfocarPaso = true; });
  const pasos = { marca: pasoMarca, datos: pasoDatos, firma: pasoFirma, correo: pasoCorreo, prueba: pasoPrueba, produccion: pasoProduccion, listo: pasoListo };
  pasos[paso]({
    caja: $('#in-cuerpo'), p, ck, smtp, hechos, enProduccion,
    atras: n > 0 ? `<a class="btn btn-fantasma inicio-atras" href="#/inicio?paso=${claves[n - 1]}">${ic('atras')}Atrás</a>` : '',
    seguir: () => siguientePaso(paso, hechos)
  });
  if (enfocarPaso) { enfocarPaso = false; $('#in-titulo').focus({ preventScroll: true }); }
}

// Envía el formulario de un paso: bloquea el botón, muestra el error junto a su campo y avanza si salió bien.
function alGuardarPaso(caja, texto, guardar, seguir) {
  $('form', caja).addEventListener('submit', async e => {
    const btn = $('#in-seguir'), vigente = enPantalla();
    limpiarErrores(caja);
    ocupado(btn, true, texto);
    try {
      if (await guardar(e.target, Object.fromEntries(new FormData(e.target))) === false) return ocupado(btn, false);
      await refrescarSesion();
      if (vigente()) seguir();
    } catch (err) { if (vigente()) { ocupado(btn, false); mostrarError(err, caja); } }
  });
}
const pieDePaso = (atras, texto, extra = '') => `<div class="fila-acciones">${atras}${extra}<button class="btn btn-primario" type="submit" form="f-inicio" id="in-seguir">${texto}</button></div>`;
const enlacePaso = (paso, texto) => `<a href="#/inicio?paso=${paso}">${texto}</a>`;

function pasoMarca({ caja, p, atras, seguir }) {
  caja.innerHTML = `<p class="tenue texto-ayuda">Así te reconocerán tus clientes en la factura en PDF y en el correo. Puedes cambiarlo cuando quieras.</p>
    <form id="f-inicio" novalidate class="form-grid obligatorios">
      <div class="campo c6"><label for="in-nombre">Nombre del negocio</label><input class="input" id="in-nombre" name="nombre" value="${h(p.nombre)}" maxlength="60" autocomplete="organization" required></div>
      ${campoColor('primario', 'Color del negocio', p.colores.primario, '')}
      <div class="campo c12"><label for="in-logo">Logo</label>
        ${p.tieneLogo ? `<div class="preview-logo inicio-logo">${imgLogo({ ...p, _v: Date.now() }, `Logo actual de ${p.nombre}`)}</div>` : ''}
        <input class="input" type="file" id="in-logo" accept="image/png,image/jpeg"><span class="ayuda">Opcional. PNG o JPG de hasta 2 MB, mejor si es horizontal.</span></div>
    </form>${pieDePaso(atras, 'Guardar y continuar')}`;
  enlazarColores(caja);
  alGuardarPaso(caja, 'Guardando…', async (f, d) => {
    await api('PUT', `/api/perfiles/${p.id}`, { nombre: d.nombre, colores: { primario: d.primario } });
    const logo = $('#in-logo').files[0];
    if (!logo) return;
    try { await api('POST', `/api/perfiles/${p.id}/logo`, { imagenBase64: await leerArchivo(logo) }); }
    catch (e) { marcarCampo($('#in-logo'), e.message); return false; }
  }, seguir);
}

function pasoDatos({ caja, p, atras, seguir }) {
  const e = p.emisor;
  const op = (v, actual, texto = v) => `<option value="${h(v)}" ${v === actual ? 'selected' : ''}>${h(texto)}</option>`;
  caja.innerHTML = `<p class="tenue texto-ayuda">Cópialos tal como constan en tu certificado de RUC.</p>
    <form id="f-inicio" novalidate class="form-grid obligatorios">
      <div class="campo c5"><label for="in-ruc">RUC</label><input class="input mono" id="in-ruc" name="ruc" value="${h(e.ruc)}" maxlength="13" inputmode="numeric" required></div>
      <div class="campo c7"><label for="in-razon">Razón social</label><input class="input" id="in-razon" name="razonSocial" value="${h(e.razonSocial)}" required><span class="ayuda">Si eres persona natural, tus apellidos y nombres.</span></div>
      <div class="campo c12"><label for="in-dir">Dirección matriz</label><input class="input" id="in-dir" name="dirMatriz" value="${h(e.dirMatriz)}" required></div>
      <div class="campo c6"><label for="in-estab">Establecimiento</label><input class="input mono" id="in-estab" name="estab" value="${h(e.estab)}" maxlength="3" inputmode="numeric" required></div>
      <div class="campo c6"><label for="in-pto">Punto de emisión</label><input class="input mono" id="in-pto" name="ptoEmi" value="${h(e.ptoEmi)}" maxlength="3" inputmode="numeric" required></div>
      <div class="campo c6"><label for="in-conta">¿Obligado a llevar contabilidad?</label><select class="input" id="in-conta" name="obligadoContabilidad">${op('NO', e.obligadoContabilidad, 'No')}${op('SI', e.obligadoContabilidad, 'Sí')}</select></div>
      <div class="campo c6"><label for="in-rimpe">Régimen RIMPE</label><select class="input" id="in-rimpe" name="rimpe">${S.catalogos.rimpe.map(r => op(r, e.rimpe, r || 'No aplica (régimen general)')).join('')}</select></div>
      <p class="mini c12 nota-obligatorio">Si tienes un solo local, el establecimiento y el punto de emisión suelen ser 001. ¿Eres contribuyente especial o agente de retención? Agrégalo en <a href="#/config?tab=perfiles&id=${p.id}&sec=emisor">Datos del emisor</a>.</p>
    </form>${pieDePaso(atras, 'Guardar y continuar')}`;
  alGuardarPaso(caja, 'Guardando…', async (f, d) => {
    const falta = !/^\d{13}$/.test(d.ruc.replace(/\D/g, '')) ? [f.ruc, 'El RUC tiene 13 dígitos.']
      : !d.razonSocial.trim() ? [f.razonSocial, 'Escribe la razón social.']
      : !d.dirMatriz.trim() ? [f.dirMatriz, 'Escribe la dirección.'] : null;
    if (falta) { marcarCampo(...falta); return false; }
    await api('PUT', `/api/perfiles/${p.id}`, { emisor: d });
  }, seguir);
}

function pasoFirma({ caja, p, hechos, atras, seguir }) {
  const f = p.firma;
  caja.innerHTML = `<p class="tenue texto-ayuda">Es el archivo .p12 o .pfx que te entregó la entidad que emitió tu firma, con la contraseña que elegiste. Se guarda solo en este servidor.</p>
    ${f.cargada ? `<div class="aviso ${hechos.firma ? 'ok' : 'bad'} aviso-pagina">${ic(hechos.firma ? 'check' : 'alerta')}<span>Firma de <b>${h(f.titular)}</b>, ${hechos.firma ? 'vigente hasta el' : 'vencida el'} ${fecha(f.validoHasta)}. ${hechos.firma ? 'Sube otro archivo solo si quieres cambiarla.' : 'Sube el archivo nuevo.'}</span></div>` : ''}
    <form id="f-inicio" novalidate class="form-grid">
      <div class="campo c6"><label for="in-p12">Archivo de la firma</label><input class="input" type="file" id="in-p12" name="archivo" accept=".p12,.pfx"></div>
      <div class="campo c6"><label for="in-p12clave">Contraseña de la firma</label><input class="input" type="password" id="in-p12clave" name="password" autocomplete="off"></div>
    </form>${pieDePaso(atras, hechos.firma ? 'Continuar' : 'Validar y continuar')}`;
  alGuardarPaso(caja, 'Validando…', async (form, d) => {
    const archivo = $('#in-p12').files[0];
    if (!archivo && hechos.firma) return;
    if (!archivo) { marcarCampo($('#in-p12'), 'Selecciona el archivo .p12 o .pfx de tu firma.'); return false; }
    await api('POST', `/api/perfiles/${p.id}/firma`, { archivoBase64: await leerArchivo(archivo), password: d.password });
  }, seguir);
}

function pasoCorreo({ caja, smtp: s, ck, atras, seguir }) {
  caja.innerHTML = `<p class="tenue texto-ayuda">El PDF y el XML le llegarán a tu cliente desde este buzón en cuanto el SRI autorice la factura. Si lo dejas para después, podrás descargarlos y enviarlos tú.</p>
    ${chipsSmtp()}
    <form id="f-inicio" class="form-grid espacio-arriba obligatorios" novalidate>
      <div class="campo c6"><label for="in-user">Usuario</label><input class="input" id="in-user" name="user" value="${h(s.user)}" autocomplete="off" placeholder="facturacion@tudominio.com" required></div>
      <div class="campo c6"><label for="in-pass">Contraseña</label><input class="input" id="in-pass" name="pass" type="password" autocomplete="new-password" placeholder="${s.tienePass ? 'Guardada. Escribe para cambiarla' : ''}" ${s.tienePass ? '' : 'required'}></div>
      <div class="campo c8"><label for="in-host">Servidor SMTP</label><input class="input" id="in-host" name="host" value="${h(s.host)}" required></div>
      <div class="campo c4"><label for="in-port">Puerto</label><input class="input" id="in-port" name="port" type="number" value="${h(s.port)}" required></div>
      <div class="campo c12"><label for="in-para">Enviar una prueba a</label><input class="input" id="in-para" name="para" type="email" autocomplete="email" placeholder="Un correo tuyo que puedas revisar" required></div>
    </form>${pieDePaso(atras, 'Probar y guardar', `<button class="btn" type="button" id="in-saltar">${ck.smtp ? 'Continuar sin cambios' : 'Saltar por ahora'}</button>`)}`;
  enlazarPresets(caja, $('#f-inicio'));
  $('#in-saltar').addEventListener('click', () => { if (!ck.smtp) grabar(SIN_CORREO, '1'); seguir(); });
  alGuardarPaso(caja, 'Enviando la prueba…', async (f, d) => {
    const falta = [[f.user, 'Escribe el usuario del buzón.'], !s.tienePass && [f.pass, 'Escribe la contraseña.'], [f.host, 'Escribe el servidor o elige tu proveedor arriba.'], [f.para, 'Escribe el correo que recibirá la prueba.']].find(x => x && !x[0].value.trim());
    if (falta) { marcarCampo(...falta); return false; }
    const { para, ...smtp } = d;
    smtp.secure = Number(d.port) === 465;
    // Primero se prueba y solo se guarda si el correo salió.
    await api('POST', '/api/config/smtp/probar', { para, smtp });
    await api('PUT', '/api/config', { smtp });
    toast(`Prueba enviada. Revisa la bandeja de ${para}`, 'ok');
  }, seguir);
}

function faltaParaEmitir(hechos) {
  const falta = ['datos', 'firma'].filter(k => !hechos[k]);
  return falta.length ? `<div class="aviso warn">${ic('alerta')}<span>Antes completa: ${falta.map(k => enlacePaso(k, PASOS[k])).join(' y ')}.</span></div>` : '';
}

function pasoPrueba({ caja, p, ck, hechos, enProduccion, atras, seguir }) {
  const falta = faltaParaEmitir(hechos);
  const continuar = primario => `<button class="btn${primario ? ' btn-primario' : ''}" type="button" id="in-continuar">Continuar</button>`;
  caja.innerHTML = enProduccion
    ? `<p class="tenue texto-ayuda">Este negocio ya está en producción, así que no hace falta una factura de prueba.</p><div class="fila-acciones">${atras}${continuar(true)}</div>`
    : `<p class="tenue texto-ayuda">Emite una factura de $1,00 más IVA a consumidor final en el ambiente de pruebas del SRI. No tiene validez tributaria y confirma que tus datos y tu firma funcionan.</p>
      <p class="tenue texto-ayuda">El SRI pide que primero te habilites en pruebas: en SRI en línea, entra a Facturación electrónica.</p>
      ${falta}<div id="in-resultado" role="status">${ck.prueba && !falta ? `<div class="aviso ok">${ic('check')}<span>Ya tienes una factura de prueba autorizada.</span></div>` : ''}</div>
      <div class="fila-acciones">${atras}${ck.prueba ? '' : `<button class="btn" type="button" id="in-continuar">Saltar por ahora</button>`}<button class="btn${ck.prueba ? '' : ' btn-primario'}" type="button" id="in-emitir" ${falta ? 'disabled' : ''}>${ic('firma')}${ck.prueba ? 'Emitir otra' : 'Emitir factura de prueba'}</button>${ck.prueba ? continuar(true) : ''}</div>`;
  $('#in-continuar').addEventListener('click', seguir);
  $('#in-emitir')?.addEventListener('click', async e => {
    const btn = e.currentTarget, vigente = enPantalla(), caja = $('#in-resultado');
    ocupado(btn, true, 'Firmando y enviando…');
    caja.innerHTML = '';
    try {
      const c = await api('POST', `/api/perfiles/${p.id}/factura-prueba`);
      if (!vigente()) return;
      const ok = c.estado === 'AUTORIZADO', espera = ['FIRMADO', 'RECIBIDA', 'EN PROCESO'].includes(c.estado);
      caja.innerHTML = `<div class="aviso ${ok ? 'ok' : espera ? 'warn' : 'bad'}">${ic(ok ? 'check' : 'alerta')}<span>${ok ? `El SRI autorizó la factura de prueba <b>${h(c.numero)}</b>. <button class="enlace" type="button" id="in-pdf">Abrir el PDF</button>`
        : espera ? `La factura <b>${h(c.numero)}</b> está firmada, pero el SRI todavía no responde. Se reintenta sola cada 2 minutos: puedes seguir y ver el resultado en <a href="#/comprobantes">Comprobantes</a>.${c.ultimoError ? `<br><small>${h(c.ultimoError)}</small>` : ''}`
        : 'El SRI devolvió la factura. Corrige lo que indica abajo y emite otra.'}</span></div>${ok ? '' : mensajesSRI(c.mensajes)}`;
      $('#in-pdf')?.addEventListener('click', () => abrirConToken(`/api/comprobantes/${c.id}/pdf`));
      ocupado(btn, false);
      if (ok || espera) {
        btn.remove();
        const sig = $('#in-continuar');
        sig.textContent = 'Continuar';
        sig.classList.add('btn-primario');
        sig.focus({ preventScroll: true });
      }
      if (ok) hechos.prueba = true;
    } catch (err) { if (vigente()) { ocupado(btn, false); caja.innerHTML = `<div class="aviso bad">${ic('alerta')}<span>${h(err.message)}</span></div>`; } }
  });
}

function pasoProduccion({ caja, p, hechos, enProduccion, atras }) {
  const seguir = () => irAPaso('listo');
  if (enProduccion) {
    caja.innerHTML = `<div class="aviso ok">${ic('check')}<span>Este negocio ya emite facturas con validez tributaria.</span></div><div class="fila-acciones">${atras}<button class="btn btn-primario" type="button" id="in-continuar">Continuar</button></div>`;
    $('#in-continuar').addEventListener('click', seguir);
    return;
  }
  const falta = faltaParaEmitir(hechos);
  caja.innerHTML = `<p class="tenue texto-ayuda">Desde aquí, cada factura que emitas será real. Antes, solicita la emisión en producción en SRI en línea, dentro de Facturación electrónica.</p>
    ${falta || (hechos.prueba ? '' : `<div class="aviso info">${ic('info')}<span>Aún no tienes una factura de prueba autorizada. Conviene ${enlacePaso('prueba', 'emitir una')} antes.</span></div>`)}
    <form id="f-inicio" novalidate class="form-grid espacio-arriba">
      ${p.serieEnProduccion ? '' : `<div class="campo c12"><label for="in-previas">¿Ya emitiste facturas electrónicas reales con la serie ${h(p.serie)}?</label><select class="input" id="in-previas" name="previas"><option value="">Elige una opción</option><option value="no">No, estas serán las primeras</option><option value="si">Sí, con otro sistema</option></select><span class="ayuda">Define desde qué número sigue la numeración. Las facturas de prueba no cuentan.</span></div>
      <div class="campo c6" data-previas hidden><label for="in-ult01">Número de la última factura</label><input class="input mono" id="in-ult01" name="ult01" type="number" min="1" inputmode="numeric" placeholder="Ej.: 152"></div>
      <div class="campo c6" data-previas hidden><label for="in-ult04">Número de la última nota de crédito</label><input class="input mono" id="in-ult04" name="ult04" type="number" min="0" inputmode="numeric" placeholder="0 si no tienes"></div>`}
      <div class="campo c12"><label class="switch"><input type="checkbox" id="in-habilitado" name="habilitado"> El SRI ya me habilitó en producción</label></div>
    </form>${pieDePaso(atras, 'Pasar a producción', '<a class="btn" href="#/panel">Seguir en pruebas</a>')}`;
  $('#in-seguir').disabled = !!falta;
  const previas = $('#in-previas');
  previas?.addEventListener('change', () => $$('[data-previas]', caja).forEach(c => { c.hidden = previas.value !== 'si'; }));
  alGuardarPaso(caja, 'Guardando…', async (f, d) => {
    const u01 = Number(d.ult01), u04 = Number(d.ult04 || 0);
    const mal = previas && !d.previas ? [previas, 'Elige una opción.']
      : d.previas === 'si' && !(Number.isInteger(u01) && u01 > 0) ? [f.ult01, 'Escribe el número, sin la serie.']
      : d.previas === 'si' && !(Number.isInteger(u04) && u04 >= 0) ? [f.ult04, 'Escribe el número, sin la serie.']
      : !f.habilitado.checked ? [f.habilitado, 'Confírmalo para continuar. Sin esa habilitación, el SRI rechaza las facturas.'] : null;
    if (mal) { marcarCampo(...mal); return false; }
    await api('PUT', `/api/perfiles/${p.id}`, {
      emisor: { ambiente: '2' },
      ...(previas ? { secuenciales: d.previas === 'si' ? { '01': u01, '04': u04 } : { '01': 0, '04': 0 } } : {})
    });
  }, seguir);
}

function pasoListo({ caja, p, ck, enProduccion }) {
  const n = `${p.serie}-${String((p.secuenciales['01'] || 0) + 1).padStart(9, '0')}`;
  caja.innerHTML = `<p class="tenue texto-ayuda">${enProduccion ? `<b>${h(p.nombre)}</b> ya puede emitir facturas reales. La próxima será la <span class="mono">${n}</span>.` : `<b>${h(p.nombre)}</b> todavía está en pruebas: lo que emitas no tiene validez tributaria. ${enlacePaso('produccion', 'Pasar a producción')}`}</p>
    <ul class="lista-ayuda inicio-despues">
      ${ck.smtp ? '' : `<li>Las facturas no salen por correo todavía. ${enlacePaso('correo', 'Configurar el correo')}</li>`}
      <li>Guarda tus <a href="#/productos">productos y servicios</a> para no escribirlos en cada factura.</li>
      <li>Respalda la carpeta de datos: ahí están tus facturas y tu firma.</li>
    </ul>
    <div class="fila-acciones"><a class="btn" href="#/panel">Ir al panel</a><a class="btn btn-primario" href="#/nueva">${ic('mas')}Nueva factura</a></div>`;
}

// ================= Configuración =================
// Admin: Perfiles · Correo (SMTP compartido) · Usuarios · Cuenta.  Facturador: solo "Mi cuenta".
const leerArchivo = file => new Promise((res, rej) => { const r = new FileReader(); r.onload = () => res(r.result); r.onerror = () => rej(new Error('No se pudo leer el archivo.')); r.readAsDataURL(file); });
function parametros() { return new URLSearchParams(location.hash.split('?')[1] || ''); }
const irA = query => { history.replaceState(null, '', '#/config?' + new URLSearchParams(query)); pintarConfig(); };

async function refrescarSesion() {
  await cargarSesion();
  pintarPerfilLateral();
  actualizarAmbiente();
}

function vistaConfig(v) {
  v.innerHTML = '<div id="config-raiz"></div>';
  pintarConfig();
}

// Dibuja un menú de secciones. Al cambiar de sección el menú se vuelve a dibujar: se devuelve el foco al enlace usado.
const menuSecciones = (clase, nombre, items, actual, url) => `<nav class="${clase}" aria-label="${nombre}">${Object.entries(items).map(([k, n]) => `<a href="${url(k)}" data-seccion="${clase}-${k}"${k === actual ? ' class="activo" aria-current="page"' : ''}>${n}</a>`).join('')}</nav>`;
let focoSeccion = '';
document.addEventListener('click', e => { const a = e.target.closest('[data-seccion]'); focoSeccion = a && !a.hasAttribute('aria-current') ? a.dataset.seccion : ''; });
function devolverFoco(raiz) {
  const a = focoSeccion && $(`[data-seccion="${focoSeccion}"]`, raiz);
  if (a) { a.focus({ preventScroll: true }); focoSeccion = ''; }
}

function pintarConfig() {
  const raiz = $('#config-raiz');
  if (!raiz) return;
  S.turno++;
  if (!esAdmin()) { raiz.innerHTML = '<div id="tab-cuerpo"></div>'; return tabCuenta($('#tab-cuerpo')); }
  const q = parametros();
  const tabs = { perfiles: 'Perfiles', correo: 'Correo de salida', usuarios: 'Usuarios', cuenta: 'Mi cuenta' };
  const tab = tabs[q.get('tab')] ? q.get('tab') : 'perfiles';
  raiz.innerHTML = `${menuSecciones('tabs', 'Configuración', tabs, tab, k => `#/config?tab=${k}`)}<div id="tab-cuerpo"></div>`;
  const cuerpo = $('#tab-cuerpo');
  devolverFoco(raiz);
  if (tab === 'perfiles') return q.get('id') ? editorPerfil(cuerpo, q.get('id'), q.get('sec') || 'identidad') : listaPerfiles(cuerpo);
  if (tab === 'correo') return tabCorreo(cuerpo);
  if (tab === 'usuarios') return tabUsuarios(cuerpo);
  return tabCuenta(cuerpo);
}

// ---------- Perfiles: listado ----------
function chipFirma(p) {
  if (!p.firma.cargada) return marcaEstado('bad', 'alerta', 'Sin firma');
  const dias = p.firma.validoHasta ? Math.ceil((new Date(p.firma.validoHasta) - Date.now()) / 864e5) : null;
  if (dias !== null && dias <= 0) return marcaEstado('bad', 'alerta', 'Firma vencida');
  if (dias !== null && dias <= 30) return marcaEstado('warn', 'reloj', `La firma vence en ${dias} día${dias === 1 ? '' : 's'}`);
  return marcaEstado('ok', 'check', 'Firma vigente');
}

async function listaPerfiles(cuerpo) {
  cuerpo.innerHTML = cargando('los perfiles');
  let lista;
  try { lista = await api('GET', '/api/perfiles'); } catch (e) { if (cuerpo.isConnected) mostrarFalla(cuerpo, 'los perfiles', e, () => listaPerfiles(cuerpo)); return; }
  if (!cuerpo.isConnected) return;
  const plural = (n, uno) => `${n} ${uno}${n === 1 ? '' : 's'}`;
  cuerpo.innerHTML = `
    <div class="seccion-cabecera">
      <div>
        <h2>Perfiles de facturación</h2>
        <p>Cada perfil factura con su propio RUC, firma electrónica, logo y colores. Crea otro para una marca, un RUC o un punto de emisión distinto. Todos envían desde el mismo correo de salida.</p>
      </div>
      <button class="btn btn-primario" type="button" id="pf-nuevo">${ic('mas')}Nuevo perfil</button>
    </div>
    <div class="perfiles-grid">
      ${lista.map(p => `
      <article class="perfil-card" style="--pc:${h(p.paleta['--brand'])};--pa:${h(p.paleta['--accent'])};--ps:${h(p.paleta['--on-brand'])}">
        <div class="perfil-card-logo">${imgLogo(p, `Logo de ${p.nombre}`)}</div>
        <div class="perfil-card-cuerpo">
          <div class="perfil-card-titulo">
            <h3>${h(p.nombre)}</h3>
            ${p.id === S.perfilId ? etiqueta('En uso') : ''}
          </div>
          <p class="mini">${p.razonSocial ? h(p.razonSocial) : 'Emisor sin completar'}</p>
          <p class="mini mono">${p.ruc ? `RUC ${h(p.ruc)} · ` : ''}Serie ${h(p.serie)}</p>
          <div class="perfil-card-tags">
            ${chipFirma(p)}
            ${p.ambiente === '2' ? marcaEstado('ok', 'check', 'En producción') : marcaEstado('warn', 'alerta', 'En pruebas')}
          </div>
        </div>
        <footer class="perfil-card-pie">
          <span class="mini">${plural(p.comprobantes, 'comprobante')}, ${plural(p.usuarios, 'facturador').replace(/rs$/, 'res')}</span>
          <div class="perfil-card-acciones">
            ${p.id !== S.perfilId ? `<button class="btn btn-sm btn-fantasma" type="button" data-usar="${p.id}" aria-label="Usar ${h(p.nombre)}">Usar</button>` : ''}
            <a class="btn btn-sm" href="#/config?tab=perfiles&id=${p.id}" aria-label="Editar ${h(p.nombre)}">${ic('editar')}Editar</a>
          </div>
        </footer>
      </article>`).join('')}
    </div>`;
  $('#pf-nuevo').addEventListener('click', () => modalNuevoPerfil(lista));
  $$('[data-usar]', cuerpo).forEach(b => b.addEventListener('click', () => { cambiarPerfil(b.dataset.usar); }));
}

function campoColor(nombre, etiqueta, valor, ayuda) {
  const v = valor || '';
  return `<div class="campo campo-color">
    <label for="cl-${nombre}">${etiqueta}</label>
    <div class="color-fila">
      <input type="color" id="cp-${nombre}" value="${h(v || '#334155')}" aria-label="${etiqueta}: selector">
      <input class="input mono" id="cl-${nombre}" name="${nombre}" value="${h(v)}" placeholder="#RRGGBB" maxlength="7" spellcheck="false">
    </div>
    ${ayuda ? `<span class="ayuda">${ayuda}</span>` : ''}
  </div>`;
}

// Mismo criterio que src/marca.js: texto blanco u oscuro según cuál contraste más.
function textoSobre(hex) {
  const [r, g, b] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16) / 255).map(v => (v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b > 0.2 ? '#14181E' : '#FFFFFF';
}

function enlazarColores(raiz, alCambiar) {
  $$('.campo-color', raiz).forEach(c => {
    const picker = $('input[type=color]', c), texto = $('input.input', c);
    picker.addEventListener('input', () => { texto.value = picker.value.toUpperCase(); alCambiar?.(); });
    texto.addEventListener('input', () => { if (/^#[0-9a-f]{6}$/i.test(texto.value)) picker.value = texto.value; alCambiar?.(); });
  });
}

function modalNuevoPerfil(lista) {
  modal({
    titulo: 'Nuevo perfil de facturación',
    cuerpo: `<form id="f-np" novalidate class="form-grid">
      <div class="campo c12"><label for="np-nombre">Nombre del perfil</label><input class="input" id="np-nombre" name="nombre" placeholder="Ej.: Marca 1, Sucursal Norte" required><span class="ayuda">Solo se usa dentro del sistema. Lo que ve el cliente es la razón social y el logo.</span></div>
      <div class="campo c12"><label for="np-copiar">Partir de</label><select class="input" id="np-copiar" name="copiarDe"><option value="">Perfil en blanco</option>${lista.map(p => `<option value="${p.id}">Copiar emisor de ${h(p.nombre)}</option>`).join('')}</select><span class="ayuda">Útil cuando es otra marca del mismo RUC: copia razón social, dirección y serie.</span></div>
      <div class="campo c12" id="np-firma-campo" hidden><label class="switch"><input type="checkbox" name="copiarFirma" checked> También usar la misma firma electrónica (.p12)</label></div>
      ${campoColor('primario', 'Color principal', '', 'Botones, encabezados del PDF y del correo.')}
      ${campoColor('acento', 'Color de acento', '', 'Detalles y líneas.')}
    </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn btn-primario" type="submit" form="f-np" id="np-crear">${ic('mas')}Crear y configurar</button>`,
    alAbrir: (el, cerrar) => {
      const f = $('#f-np', el);
      $$('.campo-color', el).forEach(c => c.classList.add('c6'));
      enlazarColores(el);
      $('#np-copiar', el).addEventListener('change', e => { $('#np-firma-campo', el).hidden = !e.target.value; });
      $('#np-crear', el).addEventListener('click', async ev => {
        const d = Object.fromEntries(new FormData(f));
        const btn = ev.currentTarget; ocupado(btn, true, 'Creando…');
        try {
          const p = await api('POST', '/api/perfiles', { nombre: d.nombre, copiarDe: d.copiarDe, copiarFirma: !!d.copiarFirma, colores: { primario: d.primario, acento: d.acento } });
          cerrar(); await refrescarSesion();
          toast(`Perfil "${p.nombre}" creado.`, 'ok');
          irA({ tab: 'perfiles', id: p.id, sec: 'identidad' });
        } catch (e) { ocupado(btn, false); mostrarError(e, el); }
      });
    }
  });
}

// ---------- Perfiles: editor ----------
const SECCIONES_PERFIL = { identidad: 'Identidad y logo', emisor: 'Datos del emisor', firma: 'Firma electrónica', numeracion: 'Numeración', correo: 'Remitente', usuarios: 'Usuarios', api: 'Integraciones' };

async function editorPerfil(cuerpo, id, sec) {
  cuerpo.innerHTML = cargando('el perfil');
  let p;
  try { p = await api('GET', '/api/perfiles/' + id); }
  catch (e) { if (cuerpo.isConnected) mostrarFalla(cuerpo, 'el perfil', e, () => editorPerfil(cuerpo, id, sec)); return; }
  if (!cuerpo.isConnected) return;
  if (!SECCIONES_PERFIL[sec]) sec = 'identidad';
  cuerpo.innerHTML = `
    <div class="editor-cabecera" style="--pc:${h(p.paleta['--brand'])};--ps:${h(p.paleta['--on-brand'])}">
      <a class="btn btn-fantasma btn-sm" href="#/config?tab=perfiles">${ic('atras')}Perfiles</a>
      <div class="editor-titulo">
        <span class="editor-logo">${imgLogo({ ...p, _v: Date.now() })}</span>
        <div><h2>${h(p.nombre)}</h2><p class="mini mono">${p.ruc ? 'RUC ' + h(p.ruc) + ' · ' : ''}Serie ${h(p.serie)}</p></div>
      </div>
      <div class="editor-acciones">
        ${p.id !== S.perfilId ? `<button class="btn btn-sm" type="button" id="pe-usar">Usar este perfil</button>` : etiqueta('En uso')}
        <button class="btn btn-sm btn-fantasma btn-peligro" type="button" id="pe-borrar" title="Eliminar perfil" aria-label="Eliminar perfil">${ic('basura')}</button>
      </div>
    </div>
    ${menuSecciones('subtabs', 'Secciones del perfil', SECCIONES_PERFIL, sec, k => `#/config?tab=perfiles&id=${p.id}&sec=${k}`)}
    <div id="pe-cuerpo"></div>`;
  devolverFoco(cuerpo);
  $('#pe-usar')?.addEventListener('click', () => { cambiarPerfil(p.id); });
  $('#pe-borrar').addEventListener('click', async () => {
    if (!await confirmar({ titulo: `¿Eliminar el perfil "${p.nombre}"?`, texto: 'Se borran su firma y su logo de este servidor. Esto no se puede deshacer.', accion: 'Eliminar perfil' })) return;
    try { await api('DELETE', '/api/perfiles/' + p.id); await refrescarSesion(); toast('Perfil eliminado.', 'ok'); irA({ tab: 'perfiles' }); }
    catch (e) { toast(e.message, 'error'); }
  });

  const caja = $('#pe-cuerpo');
  const guardar = async (datos, btn, mensaje) => {
    ocupado(btn, true, 'Guardando…');
    try {
      const r = await api('PUT', '/api/perfiles/' + p.id, datos);
      await refrescarSesion();
      toast(mensaje || 'Perfil guardado.', 'ok');
      ocupado(btn, false);
      return r;
    } catch (e) { ocupado(btn, false); mostrarError(e, caja); return null; }
  };
  ({ identidad: secIdentidad, emisor: secEmisor, firma: secFirma, numeracion: secNumeracion, correo: secRemitente, usuarios: secUsuariosPerfil, api: secIntegraciones })[sec](caja, p, guardar);
}

function urlVistaPrevia(p) {
  return `/api/perfiles/${p.id}/vista-previa?t=${encodeURIComponent(S.token)}&v=${Date.now()}#toolbar=0&view=FitH`;
}

function secIdentidad(caja, p, guardar) {
  caja.innerHTML = `<div class="editor-grid">
    <div class="pila">
      <section class="card card-pad">
        <h3 class="card-titulo">Identidad</h3>
        <form id="pe-ident" novalidate class="form-grid">
          <div class="campo c12"><label for="pe-nombre">Nombre del perfil</label><input class="input" id="pe-nombre" name="nombre" value="${h(p.nombre)}"></div>
          ${campoColor('primario', 'Color principal', p.colores.primario, 'Vacío: gris neutro en el PDF.')}
          ${campoColor('acento', 'Color de acento', p.colores.acento, '')}
        </form>
        <div class="muestra-colores" id="pe-muestra" aria-hidden="true">
          <span class="muestra-btn">Firmar y enviar</span>
          <span class="muestra-barra"></span>
          <span class="muestra-chip">Factura</span>
        </div>
        <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="pe-ident" id="pe-g-ident">Guardar identidad</button></div>
      </section>
      <section class="card card-pad">
        <h3 class="card-titulo">Logo para el PDF y el correo</h3>
        <div class="logo-zona">
          <div class="preview-logo">${p.tieneLogo ? imgLogo({ ...p, _v: Date.now() }, `Logo actual de ${p.nombre}`) : '<span class="mini">Sin logo todavía</span>'}</div>
          <ul class="lista-ayuda">
            <li>PNG o JPG, máximo 2 MB</li>
            <li>Horizontal, por ejemplo 1000 × 400 px</li>
            <li>Fondo blanco o transparente</li>
          </ul>
        </div>
        <div class="campo"><label for="pe-logo">Archivo</label><input class="input" type="file" id="pe-logo" accept="image/png,image/jpeg"></div>
        <div class="fila-acciones">${p.tieneLogo ? '<button class="btn btn-fantasma" id="pe-q-logo">Quitar logo</button>' : ''}<button class="btn btn-primario" id="pe-g-logo">${ic('imagen')}Subir logo</button></div>
      </section>
    </div>
    <section class="card pdf-card">
      <div class="card-head"><h3>Vista previa del PDF</h3><button class="btn btn-sm btn-fantasma" id="pe-recargar">${ic('recargar')}Actualizar</button></div>
      <div class="pdf-marco"><iframe id="pe-pdf" width="420" height="594" title="Vista previa del RIDE de ${h(p.nombre)}" src="${urlVistaPrevia(p)}"></iframe></div>
      <p class="mini pdf-nota">Muestra con datos de ejemplo. No consume numeración ni se envía al SRI.</p>
    </section>
  </div>`;
  const recargar = () => { $('#pe-pdf').src = urlVistaPrevia(p); };
  const muestra = () => {
    const pri = $('#cl-primario').value, acc = $('#cl-acento').value;
    const m = $('#pe-muestra');
    const ok = x => /^#[0-9a-f]{6}$/i.test(x);
    m.style.setProperty('--mp', ok(pri) ? pri : '#334155');
    m.style.setProperty('--mt', textoSobre(ok(pri) ? pri : '#334155'));
    m.style.setProperty('--ma', ok(acc) ? acc : ok(pri) ? pri : '#94A3B8');
  };
  enlazarColores(caja, muestra);
  muestra();
  $('#pe-recargar').addEventListener('click', recargar);
  $('#pe-g-ident').addEventListener('click', async ev => {
    const d = Object.fromEntries(new FormData($('#pe-ident')));
    const r = await guardar({ nombre: d.nombre, colores: { primario: d.primario, acento: d.acento } }, ev.currentTarget, 'Identidad guardada.');
    if (r) { recargar(); $('.editor-titulo h2').textContent = r.nombre; }
  });
  $('#pe-g-logo')?.addEventListener('click', async ev => {
    const file = $('#pe-logo').files[0];
    if (!file) return toast('Selecciona un PNG o JPG.', 'error');
    const btn = ev.currentTarget; ocupado(btn, true, 'Subiendo…');
    try { await api('POST', `/api/perfiles/${p.id}/logo`, { imagenBase64: await leerArchivo(file) }); await refrescarSesion(); toast('Logo actualizado.', 'ok'); irA({ tab: 'perfiles', id: p.id, sec: 'identidad' }); }
    catch (e) { toast(e.message, 'error'); ocupado(btn, false); }
  });
  $('#pe-q-logo')?.addEventListener('click', async () => {
    try { await api('DELETE', `/api/perfiles/${p.id}/logo`); await refrescarSesion(); irA({ tab: 'perfiles', id: p.id, sec: 'identidad' }); }
    catch (e) { toast(e.message, 'error'); }
  });
}

function secEmisor(caja, p, guardar) {
  const e = p.emisor;
  caja.innerHTML = `<div class="card card-pad"><form id="f-emisor" novalidate class="form-grid obligatorios">
      <div class="campo c4"><label for="c-ruc">RUC</label><input class="input mono" id="c-ruc" name="ruc" value="${h(e.ruc)}" maxlength="13" inputmode="numeric" placeholder="1790000000001" required></div>
      <div class="campo c8"><label for="c-razonSocial">Razón social</label><input class="input" id="c-razonSocial" name="razonSocial" value="${h(e.razonSocial)}" placeholder="Tal como consta en el RUC" required></div>
      <div class="campo c6"><label for="c-nombreComercial">Nombre comercial</label><input class="input" id="c-nombreComercial" name="nombreComercial" value="${h(e.nombreComercial)}"></div>
      <div class="campo c3"><label for="c-estab">Establecimiento</label><input class="input mono" id="c-estab" name="estab" value="${h(e.estab)}" maxlength="3" inputmode="numeric" required></div>
      <div class="campo c3"><label for="c-ptoEmi">Punto de emisión</label><input class="input mono" id="c-ptoEmi" name="ptoEmi" value="${h(e.ptoEmi)}" maxlength="3" inputmode="numeric" required></div>
      <div class="campo c12"><label for="c-dirMatriz">Dirección matriz</label><input class="input" id="c-dirMatriz" name="dirMatriz" value="${h(e.dirMatriz)}" required></div>
      <div class="campo c12"><label for="c-dirEstablecimiento">Dirección del establecimiento</label><input class="input" id="c-dirEstablecimiento" name="dirEstablecimiento" value="${h(e.dirEstablecimiento)}" placeholder="Si es igual a la matriz, déjala vacía"></div>
      <div class="campo c4"><label for="c-obligadoContabilidad">Obligado a llevar contabilidad</label><select class="input" id="c-obligadoContabilidad" name="obligadoContabilidad"><option ${e.obligadoContabilidad === 'NO' ? 'selected' : ''}>NO</option><option ${e.obligadoContabilidad === 'SI' ? 'selected' : ''}>SI</option></select></div>
      <div class="campo c4"><label for="c-contribuyenteEspecial">Contribuyente especial Nro.</label><input class="input" id="c-contribuyenteEspecial" name="contribuyenteEspecial" value="${h(e.contribuyenteEspecial)}" placeholder="Vacío si no aplica"></div>
      <div class="campo c4"><label for="c-agenteRetencion">Agente de retención Res. Nro.</label><input class="input" id="c-agenteRetencion" name="agenteRetencion" value="${h(e.agenteRetencion)}" placeholder="Vacío si no aplica"></div>
      <div class="campo c6"><label for="c-rimpe">Régimen RIMPE</label><select class="input" id="c-rimpe" name="rimpe">${S.catalogos.rimpe.map(r => `<option value="${h(r)}" ${e.rimpe === r ? 'selected' : ''}>${r ? h(r) : 'No aplica (régimen general)'}</option>`).join('')}</select></div>
      <div class="campo c6"><label for="c-ambiente">Ambiente SRI</label><select class="input" id="c-ambiente" name="ambiente"><option value="1" ${e.ambiente !== '2' ? 'selected' : ''}>Pruebas (celcer.sri.gob.ec)</option><option value="2" ${e.ambiente === '2' ? 'selected' : ''}>Producción (cel.sri.gob.ec)</option></select><span class="ayuda">Cambia a producción solo después de solicitar el paso en SRI en línea.</span></div>
      <div class="campo c4"><label for="c-telefono">Teléfono</label><input class="input" id="c-telefono" name="telefono" value="${h(e.telefono)}"></div>
      <div class="campo c4"><label for="c-email">Correo de contacto</label><input class="input" id="c-email" name="email" value="${h(e.email)}"></div>
      <div class="campo c4"><label for="c-web">Sitio web</label><input class="input" id="c-web" name="web" value="${h(e.web)}"></div>
      <p class="mini c12 nota-obligatorio">* Obligatorio para emitir</p>
    </form><div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-emisor" id="g-emisor">Guardar datos del emisor</button></div></div>`;
  $('#g-emisor').addEventListener('click', async ev => {
    const r = await guardar({ emisor: Object.fromEntries(new FormData($('#f-emisor'))) }, ev.currentTarget, 'Datos del emisor guardados.');
    if (r) $('.editor-titulo .mini').textContent = `${r.ruc ? 'RUC ' + r.ruc + ' · ' : ''}Serie ${r.serie}`;
  });
}

function secFirma(caja, p) {
  const f = p.firma;
  const dias = f.validoHasta ? Math.ceil((new Date(f.validoHasta) - Date.now()) / 864e5) : null;
  caja.innerHTML = `<div class="grid dos-col">
    <div class="card card-pad">
      <h3 class="card-titulo">Subir certificado (.p12)</h3>
      <p class="tenue texto-ayuda">Emitido por una entidad acreditada (Banco Central, Security Data, ANF, Uanataca, entre otras). Cada perfil puede tener una firma distinta. Se guarda solo en este servidor.</p>
      <div class="pila pila-sm">
        <div class="campo"><label for="p12">Archivo .p12 / .pfx</label><input class="input" type="file" id="p12" name="archivo" accept=".p12,.pfx"></div>
        <div class="campo"><label for="p12pass">Contraseña de la firma</label><input class="input" type="password" id="p12pass" name="password" autocomplete="off"></div>
      </div>
      <div class="fila-acciones"><button class="btn btn-primario" id="g-firma">${ic('firma')}Validar y guardar firma</button></div>
    </div>
    <div class="card card-pad">
      <h3 class="card-titulo">Certificado actual</h3>
      ${f.cargada ? `<dl class="det-grid una-col">
        <div><dt>Titular</dt><dd>${h(f.titular)}</dd></div>
        <div><dt>Emitido por</dt><dd>${h(f.emisor)}</dd></div>
        <div><dt>Vigencia</dt><dd>${fecha(f.validoDesde)} al ${fecha(f.validoHasta)}<br>${chipFirma(p)}</dd></div>
        <div><dt>Serie</dt><dd class="mono">${h(f.serie)}</dd></div>
      </dl>` : `<div class="aviso warn">${ic('alerta')}<span>Este perfil no tiene firma. Sin ella no puede emitir comprobantes.</span></div>`}
    </div></div>`;
  $('#g-firma').addEventListener('click', async ev => {
    const file = $('#p12').files[0];
    if (!file) { limpiarErrores(caja); return marcarCampo($('#p12'), 'Selecciona el archivo .p12 o .pfx de tu firma.'); }
    const btn = ev.currentTarget; ocupado(btn, true, 'Validando…');
    try { await api('POST', `/api/perfiles/${p.id}/firma`, { archivoBase64: await leerArchivo(file), password: $('#p12pass').value }); await refrescarSesion(); toast('Firma electrónica guardada.', 'ok'); irA({ tab: 'perfiles', id: p.id, sec: 'firma' }); }
    catch (err) { ocupado(btn, false); mostrarError(err, caja); }
  });
}

function secNumeracion(caja, p, guardar) {
  const comparten = S.sesion.perfiles.filter(x => x.id !== p.id && x.ruc && x.ruc === p.ruc && x.serie === p.serie);
  caja.innerHTML = `<div class="card card-pad ancho-texto">
    <p class="tenue texto-ayuda">Último secuencial usado en la serie <b class="mono">${h(p.serie)}</b>${p.ruc ? ` del RUC <b class="mono">${h(p.ruc)}</b>` : ''}. Si ya facturabas con otro sistema, coloca aquí el último número emitido.</p>
    ${comparten.length ? `<div class="aviso info">${ic('info')}<span>Esta serie la comparte con <b>${comparten.map(x => h(x.nombre)).join(', ')}</b> (mismo RUC y punto de emisión). La numeración es una sola para evitar números repetidos ante el SRI.</span></div>` : ''}
    <form id="f-num" novalidate class="form-grid espacio-arriba">
      <div class="campo c6"><label for="c-01">Facturas (01)</label><input class="input mono" id="c-01" type="number" min="0" name="01" value="${p.secuenciales['01']}"></div>
      <div class="campo c6"><label for="c-04">Notas de crédito (04)</label><input class="input mono" id="c-04" type="number" min="0" name="04" value="${p.secuenciales['04']}"></div>
    </form>
    <div class="aviso warn espacio-arriba">${ic('alerta')}<span>No retrocedas la numeración: el SRI rechaza claves de acceso repetidas.</span></div>
    <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-num" id="g-num">Guardar numeración</button></div></div>`;
  $('#g-num').addEventListener('click', ev => guardar({ secuenciales: Object.fromEntries(new FormData($('#f-num'))) }, ev.currentTarget, 'Numeración guardada.'));
}

function secRemitente(caja, p, guardar) {
  const c = p.correo || {};
  const sugerido = p.nombreComercial || p.razonSocial || p.nombre;
  caja.innerHTML = `<div class="card card-pad ancho-texto">
    <h3 class="card-titulo">Cómo te ve el cliente en su bandeja</h3>
    <p class="tenue texto-ayuda">Todos los perfiles envían desde el mismo buzón, que se configura en <a href="#/config?tab=correo">Correo de salida</a>. Aquí cambias el nombre que aparece y a quién le responden.</p>
    <form id="f-rem" class="form-grid" novalidate>
      <div class="campo c6"><label for="rm-nombre">Nombre del remitente</label><input class="input" id="rm-nombre" name="nombreRemitente" value="${h(c.nombreRemitente)}" placeholder="${h(sugerido)}"><span class="ayuda">Vacío: se usa el nombre comercial del emisor.</span></div>
      <div class="campo c6"><label for="rm-reply">Responder a</label><input class="input" id="rm-reply" name="replyTo" type="email" value="${h(c.replyTo)}" placeholder="${h(p.emisor.email || 'ventas@tudominio.com')}"><span class="ayuda">Vacío: se usa el correo de contacto del emisor.</span></div>
    </form>
    <div class="vista-remitente"><span class="mini">Así se verá:</span><b id="rm-vista"></b>${p.buzonSalida ? '' : '<span class="mini">Todavía no hay un correo de salida configurado, así que no se envía nada.</span>'}</div>
    <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-rem" id="g-rem">Guardar remitente</button></div></div>`;
  const vista = () => { $('#rm-vista').textContent = `${$('#rm-nombre').value || sugerido}${p.buzonSalida ? ` <${p.buzonSalida}>` : ''}`; };
  $('#rm-nombre').addEventListener('input', vista); vista();
  $('#g-rem').addEventListener('click', ev => guardar({ correo: Object.fromEntries(new FormData($('#f-rem'))) }, ev.currentTarget, 'Remitente guardado.'));
}

function secUsuariosPerfil(caja, p) {
  const lista = p.usuariosLista || [];
  caja.innerHTML = `<div class="grid dos-col">
    <div class="card">
      <div class="card-head"><h3>Facturadores de ${h(p.nombre)}</h3><span class="mini">${lista.length}</span></div>
      ${lista.length ? `<div class="tabla-wrap"><table class="tabla compacta"><thead><tr><th scope="col">Usuario</th><th scope="col">Creado</th><th scope="col"><span class="oculto">Acciones</span></th></tr></thead><tbody>
        ${lista.map(u => `<tr><td>${h(u.usuario)}</td><td class="tenue">${fecha(u.creado)}</td><td class="num"><button class="btn btn-fantasma btn-icono btn-peligro" data-borrar="${h(u.usuario)}" title="Eliminar" aria-label="Eliminar ${h(u.usuario)}">${ic('basura')}</button></td></tr>`).join('')}
      </tbody></table></div>` : vacio('clientes', 'Sin facturadores', 'Crea un usuario que solo pueda emitir con este perfil.')}
    </div>
    <div class="card card-pad">
      <h3 class="card-titulo">Nuevo facturador</h3>
      <p class="tenue texto-ayuda">Solo verá este perfil, con su logo y sus colores. Puede emitir facturas y notas de crédito y consultar sus comprobantes. No ve la configuración ni otros perfiles.</p>
      <form id="f-up" novalidate class="pila pila-sm" autocomplete="off">
        <div class="campo"><label for="up-usuario">Usuario</label><input class="input" id="up-usuario" name="usuario" autocomplete="off"></div>
        <div class="campo"><label for="up-clave">Contraseña</label><input class="input" id="up-clave" name="clave" type="password" autocomplete="new-password"><span class="ayuda">Mínimo 8 caracteres.</span></div>
      </form>
      <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-up" id="g-up">${ic('mas')}Crear facturador</button></div>
    </div></div>`;
  const recargar = () => irA({ tab: 'perfiles', id: p.id, sec: 'usuarios' });
  $('#g-up').addEventListener('click', async ev => {
    const btn = ev.currentTarget; ocupado(btn, true, 'Creando…');
    try { await api('POST', '/api/usuarios', { ...Object.fromEntries(new FormData($('#f-up'))), rol: 'facturador', perfilId: p.id }); toast('Facturador creado.', 'ok'); recargar(); }
    catch (e) { ocupado(btn, false); mostrarError(e, caja); }
  });
  $$('[data-borrar]', caja).forEach(b => b.addEventListener('click', async () => {
    if (!await confirmar({ titulo: `¿Eliminar a ${b.dataset.borrar}?`, texto: 'Se cerrará su sesión y no podrá volver a entrar. Los comprobantes que emitió se conservan.', accion: 'Eliminar usuario' })) return;
    try { await api('DELETE', '/api/usuarios/' + encodeURIComponent(b.dataset.borrar)); toast('Usuario eliminado.', 'ok'); recargar(); } catch (e) { toast(e.message, 'error'); }
  }));
}

async function secIntegraciones(caja, p) {
  caja.innerHTML = cargando('las llaves');
  let lista;
  try { lista = await api('GET', `/api/perfiles/${p.id}/llaves`); } catch (e) { if (caja.isConnected) mostrarFalla(caja, 'las llaves', e, () => secIntegraciones(caja, p)); return; }
  if (!caja.isConnected) return;
  caja.innerHTML = `<div class="grid dos-col">
    <div class="card">
      <div class="card-head"><h3>Llaves de ${h(p.nombre)}</h3><span class="mini">${lista.length}</span></div>
      ${lista.length ? `<div class="tabla-wrap"><table class="tabla compacta"><thead><tr><th scope="col">Nombre</th><th scope="col">Llave</th><th scope="col">Último uso</th><th scope="col"><span class="oculto">Acciones</span></th></tr></thead><tbody>
        ${lista.map(l => `<tr><td>${h(l.nombre)}<div class="mini">Creada el ${fecha(l.creada)}</div></td><td class="mono">${h(l.pista)}…</td><td class="tenue">${l.ultimoUso ? fechaHora(l.ultimoUso) : 'Sin uso'}</td><td class="num"><button class="btn btn-fantasma btn-icono btn-peligro" data-borrar="${h(l.id)}" title="Eliminar" aria-label="Eliminar la llave ${h(l.nombre)}">${ic('basura')}</button></td></tr>`).join('')}
      </tbody></table></div>` : vacio('llave', 'Sin llaves', 'Crea una para que tu tienda en línea o tu punto de venta facture sin que nadie toque la pantalla.')}
    </div>
    <div class="card card-pad">
      <h3 class="card-titulo">Nueva llave</h3>
      <p class="tenue texto-ayuda">Quien tenga la llave puede emitir facturas a nombre de este negocio. Guárdala en el servidor de tu tienda, nunca en el código de una página web.</p>
      <form id="f-llave" class="pila pila-sm"><div class="campo"><label for="ll-nombre">Nombre</label><input class="input" id="ll-nombre" name="nombre" maxlength="60" placeholder="Ej.: Tienda en línea" autocomplete="off"></div></form>
      <div class="fila-acciones"><button class="btn btn-primario" id="g-llave" type="submit" form="f-llave">${ic('mas')}Crear llave</button></div>
      <p class="mini api-guia">Dirección: <span class="mono">${h(location.origin)}/api/v1</span><br><a href="/ayuda/api" target="_blank" rel="noopener">Abrir la guía de la API con ejemplos</a></p>
    </div></div>`;
  const recargar = () => irA({ tab: 'perfiles', id: p.id, sec: 'api' });
  const crear = async () => {
    const btn = $('#g-llave'); ocupado(btn, true, 'Creando…');
    try {
      const l = await api('POST', `/api/perfiles/${p.id}/llaves`, { nombre: $('#ll-nombre').value });
      recargar();
      modal({
        titulo: 'Copia tu llave ahora',
        alSalir: { titulo: '¿Ya copiaste la llave?', texto: 'Al cerrar no se vuelve a mostrar.', accion: 'Cerrar', cancelar: 'Volver a la llave' },
        cuerpo: `<div class="aviso warn aviso-pagina">${ic('alerta')}<span>Por seguridad no se vuelve a mostrar. Si la pierdes, elimínala y crea otra.</span></div><div class="clave" id="ll-valor">${h(l.llave)}</div>`,
        pie: `<button class="btn" data-cerrar>Cerrar</button><button class="btn btn-primario" id="ll-copiar">Copiar llave</button>`,
        alAbrir: el => $('#ll-copiar', el).addEventListener('click', async () => {
          try { await navigator.clipboard.writeText(l.llave); toast('Llave copiada.', 'ok'); }
          catch (_) { getSelection().selectAllChildren($('#ll-valor', el)); toast('Selecciónala y cópiala con Ctrl + C.'); }
        })
      });
    } catch (e) { ocupado(btn, false); mostrarError(e, caja); }
  };
  $('#g-llave').addEventListener('click', crear);
  $$('[data-borrar]', caja).forEach(b => b.addEventListener('click', async () => {
    const nombre = lista.find(l => l.id === b.dataset.borrar)?.nombre || '';
    if (!await confirmar({ titulo: `¿Eliminar la llave "${nombre}"?`, texto: 'El sistema que la use dejará de facturar en ese momento.', accion: 'Eliminar llave' })) return;
    try { await api('DELETE', `/api/perfiles/${p.id}/llaves/${b.dataset.borrar}`); toast('Llave eliminada.', 'ok'); recargar(); } catch (e) { toast(e.message, 'error'); }
  }));
}

// ---------- Correo de salida (compartido) ----------
async function tabCorreo(cuerpo) {
  cuerpo.innerHTML = cargando('el correo de salida');
  let c;
  try { c = await api('GET', '/api/config'); } catch (e) { if (cuerpo.isConnected) mostrarFalla(cuerpo, 'el correo de salida', e, () => tabCorreo(cuerpo)); return; }
  if (!cuerpo.isConnected) return;
  const s = c.smtp;
  const campo = (col, k, nombre, attrs = '') => `<div class="campo ${col}"><label for="sm-${k}">${nombre}</label><input class="input" id="sm-${k}" name="${k}" value="${h(s[k])}" ${attrs}></div>`;
  cuerpo.innerHTML = `<div class="grid dos-col">
    <div class="card card-pad">
      <h2 class="card-titulo">Servidor de salida</h2>
      <p class="tenue texto-ayuda">Un solo buzón para todos los perfiles. Cada perfil aparece con su propio nombre de remitente.</p>
      ${chipsSmtp()}
      <form id="f-smtp" class="form-grid espacio-arriba" novalidate>
        ${campo('c8', 'host', 'Servidor SMTP', 'placeholder="smtp.gmail.com"')}
        ${campo('c4', 'port', 'Puerto', 'type="number"')}
        <div class="campo c12"><label class="switch"><input type="checkbox" name="secure" ${s.secure ? 'checked' : ''}> Conexión SSL/TLS directa (puerto 465). Desactívala para STARTTLS (587).</label></div>
        ${campo('c6', 'user', 'Usuario', 'autocomplete="off" placeholder="facturacion@tudominio.com"')}
        <div class="campo c6"><label for="sm-pass">Contraseña</label><input class="input" id="sm-pass" name="pass" type="password" autocomplete="new-password" placeholder="${s.tienePass ? 'Guardada. Escribe para cambiarla' : 'Contraseña o clave de aplicación'}"></div>
        ${campo('c6', 'fromEmail', 'Correo remitente', 'type="email" placeholder="Vacío: el mismo usuario"')}
        ${campo('c6', 'fromName', 'Nombre por defecto', 'placeholder="Si el perfil no tiene uno propio"')}
        ${campo('c6', 'replyTo', 'Responder a (por defecto)', 'type="email" placeholder="info@tudominio.com"')}
        ${campo('c6', 'bcc', 'Copia oculta (BCC)', 'type="email" multiple placeholder="contabilidad@tudominio.com"')}
        <div class="campo c12"><label class="switch"><input type="checkbox" name="envioAutomatico" ${s.envioAutomatico ? 'checked' : ''}> Enviar al cliente en cuanto el SRI autorice</label></div>
      </form>
      <div class="fila-acciones"><button class="btn" type="button" id="p-smtp">${ic('correo')}Probar envío</button><button class="btn btn-primario" type="submit" form="f-smtp" id="g-smtp">Guardar</button></div>
    </div>
    <div class="card card-pad">
      <h2 class="card-titulo">Para que no llegue a spam</h2>
      <p class="tenue texto-ayuda">Esto se configura en tu proveedor de correo y en el DNS de tu dominio. ${PROYECTO.nombre} no puede comprobarlo por ti: usa Probar envío y revisa que el mensaje llegue a la bandeja de entrada.</p>
      <dl class="guia">
        <div><dt>Un buzón solo para facturas</dt><dd>Por ejemplo, facturacion@tudominio.com, con usuario y contraseña SMTP.</dd></div>
        <div><dt>SPF</dt><dd>Registro TXT del dominio que autoriza a tu proveedor a enviar en tu nombre.</dd></div>
        <div><dt>DKIM</dt><dd>Clave pública que te da el proveedor, publicada en el DNS.</dd></div>
        <div><dt>DMARC</dt><dd>Registro TXT en _dmarc de tu dominio. Empieza con p=none.</dd></div>
      </dl>
    </div></div>`;
  const f = $('#f-smtp');
  enlazarPresets(cuerpo, f);
  const leerSmtp = () => { const d = Object.fromEntries(new FormData(f)); d.secure = f.secure.checked; d.envioAutomatico = f.envioAutomatico.checked; return d; };
  $('#g-smtp').addEventListener('click', async ev => {
    const btn = ev.currentTarget; ocupado(btn, true, 'Guardando…');
    try { await api('PUT', '/api/config', { smtp: leerSmtp() }); toast('Correo de salida guardado.', 'ok'); } catch (e) { toast(e.message, 'error'); }
    ocupado(btn, false);
  });
  $('#p-smtp').addEventListener('click', async ev => {
    const btn = ev.currentTarget;
    const para = await pedirCorreo({ titulo: 'Probar el correo de salida', etiqueta: 'Enviar la prueba a', ayuda: 'Se guarda la configuración que ves y se envía un mensaje corto.', accion: 'Enviar prueba' });
    if (!para) return;
    ocupado(btn, true, 'Probando…');
    try { await api('PUT', '/api/config', { smtp: leerSmtp() }); await api('POST', '/api/config/smtp/probar', { para }); toast('Conexión correcta. Revisa la bandeja de ' + para, 'ok'); }
    catch (err) { toast('No se pudo enviar: ' + err.message, 'error'); }
    ocupado(btn, false);
  });
}

// ---------- Usuarios (todos) ----------
function opcionesPerfil(sel) {
  return S.sesion.perfiles.map(p => `<option value="${p.id}" ${p.id === sel ? 'selected' : ''}>${h(p.nombre)}</option>`).join('');
}

function tabUsuarios(cuerpo) {
  cuerpo.innerHTML = `<div class="grid dos-col">
    <div class="card">
      <div class="card-head"><h2>Usuarios con acceso</h2></div>
      <div id="lista-usuarios"></div>
    </div>
    <div class="card card-pad">
      <h2 class="card-titulo">Nuevo usuario</h2>
      <form id="f-usuario" novalidate class="pila pila-sm" autocomplete="off">
        <div class="campo"><label for="nu-usuario">Usuario</label><input class="input" id="nu-usuario" name="usuario" autocomplete="off"></div>
        <div class="campo"><label for="nu-clave">Contraseña</label><input class="input" id="nu-clave" name="clave" type="password" autocomplete="new-password"><span class="ayuda">Mínimo 8 caracteres.</span></div>
        <div class="campo"><label for="nu-rol">Rol</label><select class="input" id="nu-rol" name="rol"><option value="facturador">Facturador: solo un perfil</option><option value="admin">Administrador: todos los perfiles y la configuración</option></select></div>
        <div class="campo" id="nu-perfil-campo"><label for="nu-perfil">Perfil</label><select class="input" id="nu-perfil" name="perfilId">${opcionesPerfil(S.perfilId)}</select><span class="ayuda">Solo podrá facturar con este perfil y verá sus colores.</span></div>
      </form>
      <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-usuario" id="g-usuario">${ic('mas')}Crear usuario</button></div>
    </div></div>`;
  const sync = () => { $('#nu-perfil-campo').hidden = $('#nu-rol').value !== 'facturador'; };
  $('#nu-rol').addEventListener('change', sync); sync();
  const caja = $('#lista-usuarios');
  const cargar = listado({
    caja, que: 'los usuarios', vacia: '', pedir: () => api('GET', '/api/usuarios'),
    pintar: lista => {
      caja.innerHTML = `<div class="tabla-wrap"><table class="tabla apilable"><thead><tr><th scope="col">Usuario</th><th scope="col">Rol</th><th scope="col">Perfil</th><th scope="col"><span class="oculto">Acciones</span></th></tr></thead><tbody>
        ${lista.map(u => `<tr><td class="principal"><b>${h(u.usuario)}</b>${u.yo ? ` ${etiqueta('Tú')}` : ''}<small>Desde ${fecha(u.creado)}</small></td>
        <td data-l="Rol">${u.rol === 'admin' ? 'Administrador' : 'Facturador'}</td>
        <td data-l="Perfil">${u.rol === 'admin' ? 'Todos' : h(u.perfil)}</td>
        <td class="acciones-fila"><button class="btn btn-fantasma btn-icono" type="button" data-ed="${h(u.usuario)}" title="Editar" aria-label="Editar ${h(u.usuario)}">${ic('editar')}</button>${u.yo ? '' : `<button class="btn btn-fantasma btn-icono btn-peligro" type="button" data-borrar="${h(u.usuario)}" title="Eliminar" aria-label="Eliminar ${h(u.usuario)}">${ic('basura')}</button>`}</td></tr>`).join('')}
      </tbody></table></div>`;
      $$('[data-borrar]', caja).forEach(b => b.addEventListener('click', async () => {
        if (!await confirmar({ titulo: `¿Eliminar a ${b.dataset.borrar}?`, texto: 'Se cerrará su sesión y no podrá volver a entrar. Los comprobantes que emitió se conservan.', accion: 'Eliminar usuario' })) return;
        try { await api('DELETE', '/api/usuarios/' + encodeURIComponent(b.dataset.borrar)); toast('Usuario eliminado.', 'ok'); cargar(); } catch (e) { toast(e.message, 'error'); }
      }));
      $$('[data-ed]', caja).forEach(b => b.addEventListener('click', () => editarUsuario(lista.find(u => u.usuario === b.dataset.ed), cargar)));
    }
  });
  $('#g-usuario').addEventListener('click', async ev => {
    const btn = ev.currentTarget; ocupado(btn, true, 'Creando…');
    try { await api('POST', '/api/usuarios', Object.fromEntries(new FormData($('#f-usuario')))); toast('Usuario creado.', 'ok'); $('#f-usuario').reset(); sync(); cargar(); ocupado(btn, false); }
    catch (e) { ocupado(btn, false); mostrarError(e, $('#f-usuario')); }
  });
  cargar();
}

function editarUsuario(u, alGuardar) {
  modal({
    titulo: `Editar ${h(u.usuario)}`,
    cuerpo: `<form id="f-eu" novalidate class="pila pila-sm">
      <div class="campo"><label for="eu-rol">Rol</label><select class="input" id="eu-rol" name="rol"><option value="facturador" ${u.rol === 'facturador' ? 'selected' : ''}>Facturador: solo un perfil</option><option value="admin" ${u.rol === 'admin' ? 'selected' : ''}>Administrador</option></select></div>
      <div class="campo" id="eu-perfil-campo"><label for="eu-perfil">Perfil</label><select class="input" id="eu-perfil" name="perfilId">${opcionesPerfil(u.perfilId || S.perfilId)}</select></div>
      <div class="campo"><label for="eu-clave">Nueva contraseña (opcional)</label><input class="input" id="eu-clave" name="clave" type="password" autocomplete="new-password" placeholder="Déjala vacía para no cambiarla"></div>
    </form>`,
    pie: `<button class="btn" data-cerrar>Cancelar</button><button class="btn btn-primario" type="submit" form="f-eu" id="eu-g">Guardar</button>`,
    alAbrir: (el, cerrar) => {
      const sync = () => { $('#eu-perfil-campo', el).hidden = $('#eu-rol', el).value !== 'facturador'; };
      $('#eu-rol', el).addEventListener('change', sync); sync();
      $('#eu-g', el).addEventListener('click', async () => {
        try { await api('PUT', '/api/usuarios/' + encodeURIComponent(u.usuario), Object.fromEntries(new FormData($('#f-eu', el)))); toast('Usuario actualizado.', 'ok'); cerrar(); alGuardar(); }
        catch (e) { mostrarError(e, el); }
      });
    }
  });
}

// ---------- Mi cuenta ----------
function tabCuenta(cuerpo) {
  const p = perfilActivo();
  cuerpo.innerHTML = `<div class="grid dos-col">
    ${esAdmin() ? '' : `<div class="card card-pad">
      <h2 class="card-titulo">Tu perfil de facturación</h2>
      <div class="logo-zona"><div class="preview-logo">${p.tieneLogo ? imgLogo(p, `Logo de ${p.nombre}`) : '<span class="mini">Sin logo todavía</span>'}</div>
        <dl class="det-grid una-col"><div><dt>Perfil</dt><dd>${h(p.nombre)}</dd></div><div><dt>Emisor</dt><dd>${h(p.razonSocial || 'Sin completar')}<br><span class="mini mono">${h(p.ruc)}</span></dd></div><div><dt>Serie</dt><dd class="mono">${h(p.serie)}</dd></div></dl>
      </div>
      <p class="mini">Solo un administrador puede cambiar los datos del perfil.</p>
    </div>`}
    <div class="card card-pad">
      <h2 class="card-titulo">Cambiar contraseña</h2>
      <form id="f-clave" novalidate class="pila pila-sm">
        <div class="campo"><label for="cc-actual">Contraseña actual</label><input class="input" id="cc-actual" type="password" name="actual" autocomplete="current-password"></div>
        <div class="campo"><label for="cc-nueva">Nueva contraseña</label><input class="input" id="cc-nueva" type="password" name="nueva" autocomplete="new-password"><span class="ayuda">Mínimo 8 caracteres.</span></div>
      </form>
      <div class="fila-acciones"><button class="btn btn-primario" type="submit" form="f-clave" id="g-clave">Actualizar contraseña</button></div>
    </div></div>`;
  $('#g-clave').addEventListener('click', async () => {
    try { await api('POST', '/api/cambiar-clave', Object.fromEntries(new FormData($('#f-clave')))); toast('Contraseña actualizada.', 'ok'); $('#f-clave').reset(); limpiarErrores($('#f-clave')); } catch (e) { mostrarError(e, $('#f-clave')); }
  });
}

// ---------- Mostrar / ocultar contraseña ----------
// Se agrega solo a cualquier campo de contraseña que aparezca en pantalla (login, firma .p12, SMTP, usuarios…).
function botonVerClave(input) {
  if (input.dataset.verClave) return;
  input.dataset.verClave = '1';
  const caja = document.createElement('span');
  caja.className = 'clave-campo';
  input.parentNode.insertBefore(caja, input);
  caja.appendChild(input);
  const b = document.createElement('button');
  b.type = 'button';
  b.className = 'ver-clave';
  b.setAttribute('aria-label', 'Mostrar contraseña');
  b.setAttribute('aria-pressed', 'false');
  b.title = 'Mostrar contraseña';
  b.innerHTML = ic('ojo');
  b.addEventListener('click', () => {
    const ver = input.type === 'password';
    input.type = ver ? 'text' : 'password';
    b.innerHTML = ic(ver ? 'ojoNo' : 'ojo');
    const txt = ver ? 'Ocultar contraseña' : 'Mostrar contraseña';
    b.setAttribute('aria-label', txt);
    b.setAttribute('aria-pressed', String(ver));
    b.title = txt;
    input.focus({ preventScroll: true });
    const fin = input.value.length;
    try { input.setSelectionRange(fin, fin); } catch (_) {}
  });
  caja.appendChild(b);
  // Al reiniciar el formulario la contraseña vuelve a ocultarse.
  input.form?.addEventListener('reset', () => { if (input.type === 'text') b.click(); });
}

// El texto de ayuda de cada campo se asocia a él para que el lector de pantalla lo lea.
function asociarAyuda(nota) {
  const input = $('input, select, textarea', nota.closest('.campo'));
  if (!input?.id) return;
  nota.id = `${input.id}-ayuda`;
  if (!input.hasAttribute('aria-describedby')) input.setAttribute('aria-describedby', nota.id);
}

new MutationObserver(() => {
  $$('input[type=password]:not([data-ver-clave])').forEach(botonVerClave);
  $$('.campo > .ayuda:not([id])').forEach(asociarAyuda);
})
  .observe(document.body, { childList: true, subtree: true });

render();
