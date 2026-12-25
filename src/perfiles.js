// Perfiles: cada uno es un negocio (o una marca) con su emisor (RUC), firma .p12,
// logo, colores y nombre de remitente. Todos comparten el mismo buzón SMTP.
const fs = require('fs');
const path = require('path');
const db = require('./db');
const marca = require('./marca');
const catalogos = require('./catalogos');
const { limpiar, errorCampo } = require('./util');

function lista() {
  return db.cargar().perfiles;
}

function buscar(id) {
  return lista().find(p => p.id === id) || null;
}

function obtener(id) {
  const p = buscar(id);
  if (!p) throw new Error('Perfil no encontrado.');
  return p;
}

function rutaLogo(p) {
  if (!p?.logo) return null;
  const r = path.join(db.dirPerfil(p.id), path.basename(p.logo));
  return fs.existsSync(r) ? r : null;
}

function paleta(p) {
  return marca.derivarPaleta(p?.colores);
}

// Lo que necesitan el PDF y el correo para pintar la marca del negocio.
function estilo(perfilOId) {
  const p = typeof perfilOId === 'string' ? buscar(perfilOId) : perfilOId;
  const d = paleta(p).documento;
  return { ...d, logo: rutaLogo(p), perfil: p };
}

function emisorCompleto(e) {
  return /^\d{13}$/.test(e.ruc) && !!e.razonSocial && !!e.dirMatriz;
}

function secuencialesDe(p) {
  const s = db.cargar().config.secuenciales;
  const { ruc, estab, ptoEmi } = p.emisor;
  return {
    '01': s[db.claveSecuencial(ruc, '01', estab, ptoEmi)] || 0,
    '04': s[db.claveSecuencial(ruc, '04', estab, ptoEmi)] || 0
  };
}

// Vista resumida y segura (sin contraseña de la firma).
function publico(p, { completo = false } = {}) {
  const base = db.cargar();
  const r = {
    id: p.id,
    nombre: p.nombre,
    colores: p.colores,
    paleta: paleta(p).ui,
    tieneLogo: !!rutaLogo(p),
    ruc: p.emisor.ruc,
    razonSocial: p.emisor.razonSocial,
    nombreComercial: p.emisor.nombreComercial,
    ambiente: p.emisor.ambiente,
    serie: `${p.emisor.estab}-${p.emisor.ptoEmi}`,
    firma: { cargada: !!p.firma.archivo, titular: p.firma.titular, validoHasta: p.firma.validoHasta },
    listo: emisorCompleto(p.emisor) && !!p.firma.archivo,
    usuarios: base.usuarios.filter(u => u.rol === 'facturador' && u.perfilId === p.id).length,
    comprobantes: base.comprobantes.filter(c => c.perfilId === p.id).length
  };
  if (completo) {
    r.emisor = p.emisor;
    r.firma = { ...r.firma, emisor: p.firma.emisor, validoDesde: p.firma.validoDesde, serie: p.firma.serie };
    r.correo = p.correo;
    r.secuenciales = secuencialesDe(p);
  }
  return r;
}

const HEX = marca.HEX;

function aplicarCambios(p, b) {
  if (b.nombre !== undefined) {
    const n = limpiar(b.nombre, 60);
    if (!n) throw errorCampo('nombre', 'El perfil necesita un nombre.');
    if (lista().some(x => x.id !== p.id && x.nombre.toLowerCase() === n.toLowerCase())) throw errorCampo('nombre', 'Ya existe un perfil con ese nombre.');
    p.nombre = n;
  }
  if (b.colores) {
    for (const k of ['primario', 'acento']) {
      if (b.colores[k] === undefined) continue;
      const v = String(b.colores[k]).trim();
      if (v && !HEX.test(v)) throw errorCampo(k, `El color ${k} debe tener el formato #RRGGBB.`);
      p.colores[k] = v.toUpperCase();
    }
  }
  if (b.emisor) {
    const e = p.emisor;
    for (const k of Object.keys(e)) if (b.emisor[k] !== undefined) e[k] = limpiar(b.emisor[k], 300);
    e.ruc = e.ruc.replace(/\D/g, '').slice(0, 13);
    e.estab = (e.estab.replace(/\D/g, '') || '1').padStart(3, '0').slice(-3);
    e.ptoEmi = (e.ptoEmi.replace(/\D/g, '') || '1').padStart(3, '0').slice(-3);
    e.ambiente = e.ambiente === '2' ? '2' : '1';
    e.obligadoContabilidad = e.obligadoContabilidad === 'SI' ? 'SI' : 'NO';
    if (!catalogos.RIMPE.includes(e.rimpe)) e.rimpe = '';
    e.razonSocial = e.razonSocial.toUpperCase();
  }
  if (b.correo) {
    if (b.correo.nombreRemitente !== undefined) p.correo.nombreRemitente = limpiar(b.correo.nombreRemitente, 120);
    if (b.correo.replyTo !== undefined) p.correo.replyTo = limpiar(b.correo.replyTo, 200);
  }
  if (b.secuenciales && typeof b.secuenciales === 'object') {
    const s = db.cargar().config.secuenciales;
    const { ruc, estab, ptoEmi } = p.emisor;
    for (const cod of ['01', '04']) {
      const v = Number(b.secuenciales[cod]);
      if (Number.isFinite(v) && v >= 0) s[db.claveSecuencial(ruc, cod, estab, ptoEmi)] = Math.floor(v);
    }
  }
  p.actualizado = new Date().toISOString();
  return p;
}

function crear(b) {
  const base = db.cargar();
  const p = db.perfilVacio(limpiar(b.nombre, 60) || `Perfil ${base.perfiles.length + 1}`);
  // Un perfil nuevo puede partir de otro (mismo RUC, otra marca) para no repetir datos.
  const origen = b.copiarDe ? buscar(b.copiarDe) : null;
  if (origen) {
    p.emisor = { ...origen.emisor };
    if (b.copiarFirma && origen.firma.archivo) {
      const destino = path.join(db.dirPerfil(p.id), 'firma.p12');
      fs.copyFileSync(origen.firma.archivo, destino);
      fs.chmodSync(destino, 0o600);
      p.firma = { ...origen.firma, archivo: destino };
    }
  }
  base.perfiles.push(p);
  aplicarCambios(p, { ...b, nombre: p.nombre });
  return p;
}

function eliminar(id) {
  const base = db.cargar();
  const p = obtener(id);
  if (base.perfiles.length <= 1) throw new Error('Debe quedar al menos un perfil.');
  if (base.comprobantes.some(c => c.perfilId === id)) throw new Error('Este perfil ya emitió comprobantes; no se puede eliminar (el SRI exige conservarlos).');
  if (base.usuarios.some(u => u.rol === 'facturador' && u.perfilId === id)) throw new Error('Primero reasigna o elimina los usuarios de este perfil.');
  base.perfiles = base.perfiles.filter(x => x.id !== id);
  base.llaves = base.llaves.filter(l => l.perfilId !== id);
  fs.rmSync(path.join(db.PERFILES_DIR, p.id), { recursive: true, force: true });
}

function guardarLogo(p, base64) {
  const buf = Buffer.from(String(base64 || '').replace(/^data:.*?;base64,/, ''), 'base64');
  const esPng = buf.slice(0, 8).toString('hex') === '89504e470d0a1a0a';
  const esJpg = buf.slice(0, 3).toString('hex') === 'ffd8ff';
  if (!esPng && !esJpg) throw new Error('El logo debe ser PNG o JPG.');
  if (buf.length > 2 * 1024 * 1024) throw new Error('El logo pesa más de 2 MB. Usa una versión más liviana.');
  const dir = db.dirPerfil(p.id);
  for (const f of ['logo.png', 'logo.jpg']) fs.rmSync(path.join(dir, f), { force: true });
  p.logo = esPng ? 'logo.png' : 'logo.jpg';
  fs.writeFileSync(path.join(dir, p.logo), buf);
}

function quitarLogo(p) {
  if (p.logo) fs.rmSync(path.join(db.dirPerfil(p.id), path.basename(p.logo)), { force: true });
  p.logo = '';
}

module.exports = { lista, buscar, obtener, rutaLogo, paleta, estilo, publico, aplicarCambios, crear, eliminar, guardarLogo, quitarLogo, emisorCompleto };
