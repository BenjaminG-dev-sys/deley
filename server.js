require('./src/env');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');
const express = require('express');
const db = require('./src/db');
const emision = require('./src/emision');
const perfiles = require('./src/perfiles');
const { leerCertificado } = require('./src/firma');
const { probarSmtp, plantilla, nombreArchivo } = require('./src/correo');
const { uid, limpiar, r2, validarIdentificacion, errorCampo, fechaISOLocal } = require('./src/util');
const catalogos = require('./src/catalogos');
const llaves = require('./src/llaves');
const { PROYECTO, temaCss } = require('./src/marca');

const PORT = Number(process.env.PORT) || 3000;
const app = express();
app.disable('x-powered-by');
// Número de proxies delante de la app (Caddy, Nginx, Cloudflare). Con 0 se ignora X-Forwarded-For:
// si se confiara siempre en esa cabecera, cualquiera podría saltarse el límite de intentos de login.
app.set('trust proxy', Number(process.env.TRUST_PROXY) || 0);
app.use(express.json({ limit: '12mb' }));

const PUBLIC_DIR = path.join(__dirname, 'public');
const CSP = "default-src 'self'; img-src 'self' data: blob:; style-src 'self' 'unsafe-inline'; frame-src 'self' blob:; object-src 'none'; base-uri 'none'; form-action 'self'; frame-ancestors 'self'";

app.use((req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'SAMEORIGIN');
  res.setHeader('Referrer-Policy', 'no-referrer');
  next();
});

// Identidad de DeLey para la interfaz (ver src/marca.js).
app.get('/marca/tema.css', (req, res) => res.type('css').send(temaCss()));
app.get('/marca/marca.js', (req, res) => res.type('js').send(`window.__PROYECTO__ = ${JSON.stringify(PROYECTO)};\n`));
app.use(express.static(PUBLIC_DIR, {
  setHeaders: (res, archivo) => { if (archivo.endsWith('.html')) res.setHeader('Content-Security-Policy', CSP); }
}));

// Guía de la API, para abrirla desde Integraciones sin salir de la app.
app.get('/ayuda/api', (req, res) => {
  res.type('text/plain; charset=utf-8').sendFile(path.join(__dirname, 'docs', 'API.md'));
});

// ---------- Sesiones y roles ----------
// admin:      ve y configura todos los perfiles; elige con qué perfil trabaja (cabecera X-Perfil).
// facturador: queda fijo a un perfil; solo emite y consulta los comprobantes de ese perfil.
const sesiones = new Map();
const DURACION = 12 * 3600 * 1000;
const ROLES = ['admin', 'facturador'];

function hashClave(clave, sal = crypto.randomBytes(16).toString('hex')) {
  const h = crypto.scryptSync(String(clave), sal, 64).toString('hex');
  return `${sal}:${h}`;
}

function verificarClave(clave, guardada) {
  const [sal, h] = String(guardada).split(':');
  const calc = crypto.scryptSync(String(clave), sal, 64);
  return crypto.timingSafeEqual(calc, Buffer.from(h, 'hex'));
}

function nuevaSesion(usuario) {
  const token = crypto.randomBytes(32).toString('hex');
  sesiones.set(token, { usuario, expira: Date.now() + DURACION });
  return token;
}

function auth(req, res, next) {
  // El token por URL solo sirve para abrir PDF y XML en otra pestaña; nunca para modificar datos.
  const token = (req.headers.authorization || '').replace(/^Bearer\s+/i, '') || (req.method === 'GET' && req.query.t);
  const s = token && sesiones.get(token);
  const u = s && db.cargar().usuarios.find(x => x.usuario === s.usuario);
  if (!s || !u || s.expira < Date.now()) {
    if (token) sesiones.delete(token);
    return res.status(401).json({ error: 'Sesión expirada. Vuelve a iniciar sesión.' });
  }
  s.expira = Date.now() + DURACION;
  req.usuario = u.usuario;
  req.rol = u.rol;
  // El perfil activo: fijo para el facturador; elegido por el admin.
  if (u.rol === 'facturador') {
    req.perfil = perfiles.buscar(u.perfilId);
    if (!req.perfil) return res.status(403).json({ error: 'Tu usuario no tiene un perfil asignado. Pide ayuda al administrador.' });
  } else {
    const pedido = String(req.headers['x-perfil'] || req.query.p || '');
    req.perfil = perfiles.buscar(pedido) || perfiles.lista()[0];
  }
  next();
}

function soloAdmin(req, res, next) {
  if (req.rol !== 'admin') return res.status(403).json({ error: 'Solo un administrador puede hacer esto.' });
  next();
}

// Un facturador solo toca lo de su perfil. El admin, todo.
function puedeVer(req, c) {
  return req.rol === 'admin' || c.perfilId === req.perfil.id;
}

const ruta = fn => async (req, res) => {
  try {
    const r = await fn(req, res);
    if (r !== undefined && !res.headersSent) res.json(r);
  } catch (e) {
    if (!res.headersSent) res.status(400).json({ error: e.message, campo: e.campo });
  }
};

app.get('/salud', (req, res) => res.json({ ok: true }));

// API para otros sistemas: usa llaves propias, no la sesión de la pantalla.
app.use('/api/v1', require('./src/api'));

app.get('/api/estado', (req, res) => {
  const base = db.cargar();
  res.json({ requiereRegistro: base.usuarios.length === 0 });
});

app.post('/api/registro', ruta(async req => {
  const base = db.cargar();
  if (base.usuarios.length) throw new Error('Ya existe un administrador.');
  const usuario = limpiar(req.body.usuario, 60).toLowerCase();
  const clave = String(req.body.clave || '');
  if (usuario.length < 3) throw errorCampo('usuario', 'El usuario debe tener al menos 3 caracteres.');
  if (clave.length < 8) throw errorCampo('clave', 'La contraseña debe tener al menos 8 caracteres.');
  // La marca del negocio se define desde el primer minuto; luego se afina en Configuración → Perfiles.
  const negocio = limpiar(req.body.negocio, 60);
  const p = perfiles.lista()[0];
  if (negocio) {
    perfiles.aplicarCambios(p, { nombre: negocio, colores: { primario: req.body.primario || '' } });
    if (!p.emisor.nombreComercial) p.emisor.nombreComercial = negocio;
  }
  base.usuarios.push({ usuario, clave: hashClave(clave), rol: 'admin', creado: new Date().toISOString() });
  await db.guardar();
  return { token: nuevaSesion(usuario), usuario };
}));

const intentos = new Map();
const VENTANA_LOGIN = 15 * 60 * 1000;
// Se verifica contra este hash cuando el usuario no existe, para que la respuesta tarde lo mismo.
const CLAVE_FALSA = hashClave(crypto.randomBytes(16).toString('hex'));

app.post('/api/login', ruta(async req => {
  const ip = req.ip;
  const ahora = Date.now();
  for (const [k, r] of intentos) if (ahora - r.desde > VENTANA_LOGIN) intentos.delete(k);
  const reg = intentos.get(ip) || { n: 0, desde: ahora };
  if (reg.n >= 8) throw new Error('Demasiados intentos fallidos. Espera 15 minutos.');
  const base = db.cargar();
  const u = base.usuarios.find(x => x.usuario === limpiar(req.body.usuario).toLowerCase());
  const claveOk = verificarClave(req.body.clave || '', u?.clave || CLAVE_FALSA);
  if (!u || !claveOk) {
    reg.n++;
    intentos.set(ip, reg);
    throw new Error('Usuario o contraseña incorrectos.');
  }
  intentos.delete(ip);
  return { token: nuevaSesion(u.usuario), usuario: u.usuario };
}));

app.post('/api/logout', auth, (req, res) => {
  sesiones.delete((req.headers.authorization || '').replace(/^Bearer\s+/i, ''));
  res.json({ ok: true });
});

app.post('/api/cambiar-clave', auth, ruta(async req => {
  const base = db.cargar();
  const u = base.usuarios.find(x => x.usuario === req.usuario);
  if (!verificarClave(req.body.actual || '', u.clave)) throw errorCampo('actual', 'La contraseña actual no es correcta.');
  if (String(req.body.nueva || '').length < 8) throw errorCampo('nueva', 'La nueva contraseña debe tener al menos 8 caracteres.');
  u.clave = hashClave(req.body.nueva);
  const actual = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  for (const [t, s] of sesiones) if (s.usuario === u.usuario && t !== actual) sesiones.delete(t);
  await db.guardar();
  return { ok: true };
}));

app.use('/api', auth);

// Quién soy y con qué perfiles puedo trabajar (el frontend se pinta con estos colores).
app.get('/api/sesion', (req, res) => {
  const visibles = req.rol === 'admin' ? perfiles.lista() : [req.perfil];
  res.json({
    usuario: req.usuario,
    rol: req.rol,
    perfilFijo: req.rol === 'facturador' ? req.perfil.id : null,
    perfiles: visibles.map(p => perfiles.publico(p))
  });
});

// ---------- Usuarios (admin) ----------
function datosUsuario(b, base) {
  const rol = ROLES.includes(b.rol) ? b.rol : 'facturador';
  let perfilId = null;
  if (rol === 'facturador') {
    perfilId = String(b.perfilId || '');
    if (!base.perfiles.some(p => p.id === perfilId)) throw errorCampo('perfilId', 'Elige el perfil al que pertenece este facturador.');
  }
  return { rol, perfilId };
}

app.get('/api/usuarios', soloAdmin, (req, res) => {
  const base = db.cargar();
  res.json(base.usuarios.map(u => ({
    usuario: u.usuario, rol: u.rol, perfilId: u.perfilId || null,
    perfil: base.perfiles.find(p => p.id === u.perfilId)?.nombre || '',
    creado: u.creado, yo: u.usuario === req.usuario
  })));
});

app.post('/api/usuarios', soloAdmin, ruta(async req => {
  const base = db.cargar();
  const usuario = limpiar(req.body.usuario, 60).toLowerCase();
  const clave = String(req.body.clave || '');
  if (!/^[a-z0-9._@-]{3,60}$/.test(usuario)) throw errorCampo('usuario', 'El usuario debe tener al menos 3 caracteres (letras, números, punto, guion o @).');
  if (clave.length < 8) throw errorCampo('clave', 'La contraseña debe tener al menos 8 caracteres.');
  if (base.usuarios.some(u => u.usuario === usuario)) throw errorCampo('usuario', 'Ese usuario ya existe.');
  base.usuarios.push({ usuario, clave: hashClave(clave), ...datosUsuario(req.body, base), creado: new Date().toISOString(), creadoPor: req.usuario });
  await db.guardar();
  return { ok: true };
}));

app.put('/api/usuarios/:usuario', soloAdmin, ruta(async req => {
  const base = db.cargar();
  const u = base.usuarios.find(x => x.usuario === String(req.params.usuario).toLowerCase());
  if (!u) throw new Error('Usuario no encontrado.');
  const nuevo = datosUsuario(req.body, base);
  if (u.usuario === req.usuario && nuevo.rol !== 'admin') throw errorCampo('rol', 'No puedes quitarte el rol de administrador a ti mismo.');
  if (u.rol === 'admin' && nuevo.rol !== 'admin' && base.usuarios.filter(x => x.rol === 'admin').length <= 1) throw new Error('Debe quedar al menos un administrador.');
  Object.assign(u, nuevo);
  if (req.body.clave) {
    if (String(req.body.clave).length < 8) throw errorCampo('clave', 'La contraseña debe tener al menos 8 caracteres.');
    u.clave = hashClave(req.body.clave);
    for (const [t, s] of sesiones) if (s.usuario === u.usuario) sesiones.delete(t);
  }
  await db.guardar();
  return { ok: true };
}));

app.delete('/api/usuarios/:usuario', soloAdmin, ruta(async req => {
  const base = db.cargar();
  const usuario = String(req.params.usuario).toLowerCase();
  if (usuario === req.usuario) throw new Error('No puedes eliminar tu propio usuario.');
  const u = base.usuarios.find(x => x.usuario === usuario);
  if (u?.rol === 'admin' && base.usuarios.filter(x => x.rol === 'admin').length <= 1) throw new Error('Debe quedar al menos un administrador.');
  base.usuarios = base.usuarios.filter(x => x.usuario !== usuario);
  for (const [t, s] of sesiones) if (s.usuario === usuario) sesiones.delete(t);
  await db.guardar();
  return { ok: true };
}));

app.get('/api/catalogos', (req, res) => res.json({
  tarifas: catalogos.TARIFAS_IVA, formasPago: catalogos.FORMAS_PAGO, tiposId: catalogos.TIPOS_ID,
  rimpe: catalogos.RIMPE, limiteConsumidorFinal: catalogos.LIMITE_CONSUMIDOR_FINAL
}));

// ---------- Perfiles de facturador ----------
// Un facturador puede leer su propio perfil (logo y datos), pero solo el admin lo modifica.
function perfilPermitido(req) {
  const p = perfiles.obtener(req.params.id);
  if (req.rol !== 'admin' && p.id !== req.perfil.id) throw new Error('Perfil no encontrado.');
  return p;
}

app.get('/api/perfiles', soloAdmin, (req, res) => res.json(perfiles.lista().map(p => perfiles.publico(p))));

app.post('/api/perfiles', soloAdmin, ruta(async req => {
  const p = perfiles.crear(req.body || {});
  await db.guardar();
  return perfiles.publico(p, { completo: true });
}));

app.get('/api/perfiles/:id', ruta(async req => {
  const p = perfilPermitido(req);
  const r = perfiles.publico(p, { completo: true });
  if (req.rol === 'admin') {
    r.usuariosLista = db.cargar().usuarios.filter(u => u.rol === 'facturador' && u.perfilId === p.id).map(u => ({ usuario: u.usuario, creado: u.creado }));
    const { fromEmail, user } = db.cargar().config.smtp;
    r.buzonSalida = fromEmail || user || '';
    r.serieEnProduccion = db.cargar().comprobantes.some(c => c.ambiente === '2' && c.emisor.ruc === p.emisor.ruc && c.estab === p.emisor.estab && c.ptoEmi === p.emisor.ptoEmi);
  }
  return r;
}));

app.put('/api/perfiles/:id', soloAdmin, ruta(async req => {
  const p = perfiles.obtener(req.params.id);
  perfiles.aplicarCambios(p, req.body || {});
  await db.guardar();
  return perfiles.publico(p, { completo: true });
}));

app.delete('/api/perfiles/:id', soloAdmin, ruta(async req => {
  perfiles.eliminar(req.params.id);
  await db.guardar();
  return { ok: true };
}));

app.post('/api/perfiles/:id/firma', soloAdmin, ruta(async req => {
  const p = perfiles.obtener(req.params.id);
  const buf = Buffer.from(String(req.body.archivoBase64 || '').replace(/^data:.*?;base64,/, ''), 'base64');
  if (buf.length < 100) throw new Error('Selecciona el archivo .p12 de la firma electrónica.');
  const info = leerCertificado(buf, req.body.password || '');
  const destino = path.join(db.dirPerfil(p.id), 'firma.p12');
  fs.writeFileSync(destino, buf, { mode: 0o600 });
  p.firma = { archivo: destino, password: String(req.body.password || ''), ...info };
  await db.guardar();
  return perfiles.publico(p, { completo: true });
}));

app.post('/api/perfiles/:id/logo', soloAdmin, ruta(async req => {
  const p = perfiles.obtener(req.params.id);
  perfiles.guardarLogo(p, req.body.imagenBase64);
  await db.guardar();
  return perfiles.publico(p, { completo: true });
}));

app.delete('/api/perfiles/:id/logo', soloAdmin, ruta(async req => {
  const p = perfiles.obtener(req.params.id);
  perfiles.quitarLogo(p);
  await db.guardar();
  return perfiles.publico(p, { completo: true });
}));

app.get('/api/perfiles/:id/logo', ruta(async (req, res) => {
  const p = perfilPermitido(req);
  const r = perfiles.rutaLogo(p);
  res.setHeader('Cache-Control', 'no-cache');
  res.sendFile(r || path.join(PUBLIC_DIR, 'img', 'sin-logo.svg'));
}));

// PDF de muestra con el logo y los colores del perfil (no consume numeración).
app.get('/api/perfiles/:id/vista-previa', ruta(async (req, res) => {
  const p = perfilPermitido(req);
  const pdf = await emision.muestraPerfil(p);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="vista-previa-${p.nombre.replace(/[^\w-]+/g, '_')}.pdf"`);
  res.end(pdf);
}));

// Para la guía de inicio: una factura mínima que solo puede salir en el ambiente de pruebas.
app.post('/api/perfiles/:id/factura-prueba', soloAdmin, ruta(async req => {
  const p = perfiles.obtener(req.params.id);
  if (p.emisor.ambiente === '2') throw new Error('Este negocio ya está en producción: una factura de prueba sería real.');
  return emision.emitirFactura({
    cliente: { tipoId: '07' },
    items: [{ codigo: 'PRUEBA', descripcion: 'Factura de prueba', cantidad: 1, precio: 1, iva: '4' }],
    formaPago: '01'
  }, p.id);
}));

// ---------- Llaves de la API (admin) ----------
app.get('/api/perfiles/:id/llaves', soloAdmin, ruta(async req => llaves.lista(perfiles.obtener(req.params.id).id)));

app.post('/api/perfiles/:id/llaves', soloAdmin, ruta(async req => {
  const l = llaves.crear(perfiles.obtener(req.params.id).id, req.body.nombre);
  await db.guardar();
  return l;
}));

app.delete('/api/perfiles/:id/llaves/:llave', soloAdmin, ruta(async req => {
  llaves.eliminar(req.params.id, req.params.llave);
  await db.guardar();
  return { ok: true };
}));

// ---------- Configuración global (admin): un solo buzón SMTP para todos los perfiles ----------
function configPublica() {
  const c = db.cargar().config;
  return { smtp: { ...c.smtp, pass: '', tienePass: !!c.smtp.pass } };
}

app.get('/api/config', soloAdmin, (req, res) => res.json(configPublica()));

function aplicarSmtp(s, smtp = {}) {
  for (const k of ['host', 'user', 'fromName', 'fromEmail', 'replyTo', 'bcc']) if (smtp[k] !== undefined) s[k] = limpiar(smtp[k], 300);
  if (smtp.port !== undefined) s.port = Number(smtp.port) || 465;
  if (smtp.secure !== undefined) s.secure = !!smtp.secure;
  if (smtp.envioAutomatico !== undefined) s.envioAutomatico = !!smtp.envioAutomatico;
  if (smtp.pass) s.pass = String(smtp.pass);
  return s;
}

app.put('/api/config', soloAdmin, ruta(async req => {
  aplicarSmtp(db.cargar().config.smtp, req.body.smtp);
  await db.guardar();
  return configPublica();
}));

// Con `smtp` prueba esos datos sin guardarlos; sin él, prueba lo guardado.
app.post('/api/config/smtp/probar', soloAdmin, ruta(async req =>
  probarSmtp(aplicarSmtp({ ...db.cargar().config.smtp }, req.body.smtp), limpiar(req.body.para))));

// ---------- Clientes y productos (compartidos por todos los perfiles) ----------
function crud(nombre, normalizar) {
  app.get(`/api/${nombre}`, (req, res) => {
    const q = limpiar(req.query.q).toLowerCase();
    let lista = db.cargar()[nombre];
    if (q) lista = lista.filter(x => JSON.stringify(x).toLowerCase().includes(q));
    res.json(lista);
  });
  app.post(`/api/${nombre}`, ruta(async req => {
    const base = db.cargar();
    const item = { id: uid(), ...normalizar(req.body, base), creado: new Date().toISOString() };
    base[nombre].push(item);
    await db.guardar();
    return item;
  }));
  app.put(`/api/${nombre}/:id`, ruta(async req => {
    const base = db.cargar();
    const item = base[nombre].find(x => x.id === req.params.id);
    if (!item) throw new Error('No encontrado.');
    Object.assign(item, normalizar(req.body, base, item.id), { actualizado: new Date().toISOString() });
    await db.guardar();
    return item;
  }));
  app.delete(`/api/${nombre}/:id`, soloAdmin, ruta(async req => {
    const base = db.cargar();
    base[nombre] = base[nombre].filter(x => x.id !== req.params.id);
    await db.guardar();
    return { ok: true };
  }));
}

crud('clientes', (b, base, id) => {
  const c = {
    tipoId: String(b.tipoId || '05'),
    identificacion: limpiar(b.identificacion, 20),
    razonSocial: limpiar(b.razonSocial, 300).toUpperCase(),
    direccion: limpiar(b.direccion, 300),
    email: limpiar(b.email, 300),
    telefono: limpiar(b.telefono, 30)
  };
  const err = validarIdentificacion(c.tipoId, c.identificacion);
  if (err) throw errorCampo('identificacion', err);
  if (!c.razonSocial) throw errorCampo('razonSocial', 'La razón social es obligatoria.');
  if (base.clientes.some(x => x.identificacion === c.identificacion && x.id !== id)) throw errorCampo('identificacion', 'Ya existe un cliente con esa identificación.');
  return c;
});

crud('productos', (b, base, id) => {
  const p = {
    codigo: limpiar(b.codigo, 25).toUpperCase(),
    descripcion: limpiar(b.descripcion, 300),
    precio: Math.max(0, Number(b.precio) || 0),
    iva: catalogos.TARIFAS_IVA.some(t => t.codigo === String(b.iva)) ? String(b.iva) : '4',
    unidad: limpiar(b.unidad, 50),
    tipo: b.tipo === 'bien' ? 'bien' : 'servicio'
  };
  if (!p.codigo) throw errorCampo('codigo', 'El código es obligatorio.');
  if (!p.descripcion) throw errorCampo('descripcion', 'La descripción es obligatoria.');
  if (base.productos.some(x => x.codigo === p.codigo && x.id !== id)) throw errorCampo('codigo', 'Ya existe un producto con ese código.');
  return p;
});

// ---------- Comprobantes ----------
function resumen(c) {
  return {
    id: c.id, tipo: c.tipo, numero: c.numero, claveAcceso: c.claveAcceso, fechaEmision: c.fechaEmision,
    perfilId: c.perfilId, perfilNombre: perfiles.buscar(c.perfilId)?.nombre || c.perfilNombre || '',
    cliente: { razonSocial: c.cliente.razonSocial, identificacion: c.cliente.identificacion, email: c.cliente.email },
    total: c.calc.totales.total, estado: c.estado, ambiente: c.ambiente, correo: c.correo || null,
    ultimoError: c.ultimoError || '', docModificado: c.docModificado || null
  };
}

// Listados: siempre del perfil activo. El admin puede pedir todos con ?todos=1.
function delPerfil(req, lista) {
  if (req.rol === 'admin' && req.query.todos === '1') return lista;
  return lista.filter(c => c.perfilId === req.perfil.id);
}

function comprobante(req) {
  const c = db.cargar().comprobantes.find(x => x.id === req.params.id);
  if (!c || !puedeVer(req, c)) throw new Error('Comprobante no encontrado.');
  return c;
}

app.get('/api/comprobantes', (req, res) => {
  const q = limpiar(req.query.q).toLowerCase();
  const { estado, tipo, desde, hasta } = req.query;
  let lista = delPerfil(req, db.cargar().comprobantes);
  if (estado) lista = lista.filter(c => c.estado === estado);
  if (tipo) lista = lista.filter(c => c.tipo === tipo);
  if (desde) lista = lista.filter(c => fechaISOLocal(new Date(c.fechaEmision)) >= desde);
  if (hasta) lista = lista.filter(c => fechaISOLocal(new Date(c.fechaEmision)) <= hasta);
  if (q) lista = lista.filter(c => [c.numero, c.claveAcceso, c.cliente.razonSocial, c.cliente.identificacion].join(' ').toLowerCase().includes(q));
  res.json(lista.map(resumen));
});

app.get('/api/comprobantes/:id', ruta(async req => {
  const c = comprobante(req);
  const notas = db.cargar().comprobantes.filter(x => x.docModificado?.id === c.id).map(resumen);
  return { ...c, perfilNombre: resumen(c).perfilNombre, notasCredito: notas };
}));

app.get('/api/comprobantes/:id/pdf', ruta(async (req, res) => {
  const c = comprobante(req);
  const pdf = await emision.obtenerPDF(c);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `${req.query.descargar ? 'attachment' : 'inline'}; filename="${nombreArchivo(c, 'pdf')}"`);
  res.end(pdf);
}));

app.get('/api/comprobantes/:id/xml', ruta(async (req, res) => {
  const c = comprobante(req);
  const xml = emision.obtenerXML(c);
  if (!xml) throw new Error('El comprobante aún no tiene XML.');
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo(c, 'xml')}"`);
  res.end(xml);
}));

app.get('/api/comprobantes/:id/correo-vista', ruta(async (req, res) => {
  const c = comprobante(req);
  const estilo = perfiles.estilo(c.perfilId);
  const logo = estilo.logo ? `/api/perfiles/${c.perfilId}/logo?t=${encodeURIComponent(req.query.t || '')}` : '';
  const { html } = plantilla(c, logo, estilo);
  res.setHeader('Content-Type', 'text/html; charset=utf-8');
  res.setHeader('Content-Security-Policy', CSP);
  res.end(html);
}));

app.post('/api/facturas', ruta(async req => emision.emitirFactura(req.body, req.perfil.id)));

app.post('/api/facturas/previsualizar', ruta(async (req, res) => {
  const pdf = await emision.previsualizar(req.body, '01', req.perfil);
  res.setHeader('Content-Type', 'application/pdf');
  res.end(pdf);
}));

app.post('/api/notas-credito', ruta(async req => emision.emitirNotaCredito(req.body, req.rol === 'admin' ? null : req.perfil.id)));

app.post('/api/comprobantes/:id/reintentar', ruta(async req => {
  const c = comprobante(req);
  if (c.estado === 'AUTORIZADO') return c;
  const refirmar = ['DEVUELTA', 'NO AUTORIZADO'].includes(c.estado);
  return emision.procesar(c.id, { refirmar, lanzar: false });
}));

app.post('/api/comprobantes/:id/correo', ruta(async req => {
  const c = comprobante(req);
  return emision.enviarCorreo(c.id, limpiar(req.body.para));
}));

app.get('/api/panel', (req, res) => {
  const base = db.cargar();
  const p = req.perfil;
  const propios = base.comprobantes.filter(c => c.perfilId === p.id);
  const ahora = new Date();
  const mesActual = fechaISOLocal(ahora).slice(0, 7);
  // Al pasar a producción, las facturas de prueba dejan de contar como ventas y como pendientes.
  const delAmbiente = propios.filter(c => c.ambiente === (p.emisor.ambiente === '2' ? '2' : '1'));
  const aut = delAmbiente.filter(c => c.estado === 'AUTORIZADO');
  const neto = c => (c.tipo === '04' ? -1 : 1) * c.calc.totales.total;
  const ivaNeto = c => (c.tipo === '04' ? -1 : 1) * c.calc.totales.iva;
  const delMes = aut.filter(c => fechaISOLocal(new Date(c.fechaEmision)).startsWith(mesActual));
  const meses = [];
  for (let i = 5; i >= 0; i--) {
    const d = new Date(ahora.getFullYear(), ahora.getMonth() - i, 15);
    const k = fechaISOLocal(d).slice(0, 7);
    meses.push({ mes: k, total: r2(aut.filter(c => fechaISOLocal(new Date(c.fechaEmision)).startsWith(k)).reduce((s, c) => s + neto(c), 0)) });
  }
  // Lo que exige una acción: atascado en el SRI, rechazado o autorizado sin que saliera el correo.
  const porResolver = delAmbiente.filter(c => c.estado !== 'AUTORIZADO' || (c.correo && !c.correo.enviado));
  const smtp = base.config.smtp;
  res.json({
    ventasMes: r2(delMes.reduce((s, c) => s + neto(c), 0)),
    ivaMes: r2(delMes.reduce((s, c) => s + ivaNeto(c), 0)),
    facturasMes: delMes.filter(c => c.tipo === '01').length,
    porResolver: { total: porResolver.length, lista: porResolver.slice(0, 6).map(resumen) },
    meses,
    recientes: propios.slice(0, 8).map(resumen),
    checklist: {
      emisor: perfiles.emisorCompleto(p.emisor),
      firma: !!p.firma.archivo,
      firmaVence: p.firma.validoHasta || '',
      smtp: !!smtp.host && !!smtp.user && !!smtp.pass,
      prueba: propios.some(c => c.estado === 'AUTORIZADO'),
      ambiente: p.emisor.ambiente
    }
  });
});

app.use('/api', (req, res) => res.status(404).json({ error: 'Ruta no encontrada.' }));

// JSON mal formado o demasiado grande: se responde en JSON y sin detalles internos.
app.use((err, req, res, next) => {
  if (res.headersSent) return next(err);
  const status = err.status || 500;
  if (status >= 500) console.error(err);
  res.status(status).json({ error: status === 413 ? 'El archivo es demasiado grande.' : status < 500 ? 'La solicitud no es válida.' : 'Error interno del servidor.' });
});

// Para instalaciones automatizadas: crea el primer administrador con ADMIN_USER y ADMIN_PASSWORD.
function sembrarAdmin() {
  const usuario = String(process.env.ADMIN_USER || '').trim().toLowerCase();
  const clave = String(process.env.ADMIN_PASSWORD || '');
  const base = db.cargar();
  if (!usuario || base.usuarios.length) return;
  if (clave.length < 8) return console.warn('ADMIN_PASSWORD debe tener al menos 8 caracteres. No se creó el administrador.');
  base.usuarios.push({ usuario, clave: hashClave(clave), rol: 'admin', creado: new Date().toISOString(), creadoPor: 'sistema' });
  db.guardar();
}

if (require.main === module) {
  sembrarAdmin();
  emision.iniciarTrabajador();
  app.listen(PORT, () => console.log(`${PROYECTO.nombre} listo en http://localhost:${PORT}`));
}

module.exports = app;
