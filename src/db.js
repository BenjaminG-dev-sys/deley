const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const DATA_DIR = path.resolve(process.env.DATA_DIR || path.join(__dirname, '..', 'data'));
const DB_FILE = path.join(DATA_DIR, 'db.json');
const DOCS_DIR = path.join(DATA_DIR, 'comprobantes');
const PERFILES_DIR = path.join(DATA_DIR, 'perfiles');

// data/ guarda la firma y su contraseña: solo el usuario del sistema que corre la app debe leerla.
for (const d of [DATA_DIR, DOCS_DIR, PERFILES_DIR]) fs.mkdirSync(d, { recursive: true, mode: 0o700 });

const EMISOR_VACIO = {
  ruc: '',
  razonSocial: '',
  nombreComercial: '',
  dirMatriz: '',
  dirEstablecimiento: '',
  estab: '001',
  ptoEmi: '001',
  contribuyenteEspecial: '',
  obligadoContabilidad: 'NO',
  agenteRetencion: '',
  rimpe: '',
  ambiente: '1',
  telefono: '',
  email: '',
  web: ''
};
const FIRMA_VACIA = { archivo: '', password: '', titular: '', emisor: '', validoDesde: '', validoHasta: '', serie: '' };

// Estructura de la base:
//  - usuarios:     { usuario, clave, rol: 'admin' | 'facturador', perfilId }
//  - perfiles:     cada negocio con su emisor, firma, logo y colores
//  - llaves:       llaves de la API; solo se guarda su hash
//  - config:       smtp (un buzón para todos los perfiles) y secuenciales por RUC + serie
//  - clientes / productos: compartidos por todos los perfiles
//  - comprobantes: cada uno guarda perfilId
const INICIAL = {
  usuarios: [],
  perfiles: [],
  llaves: [],
  config: {
    smtp: {
      host: '', port: 465, secure: true, user: '', pass: '',
      fromName: '', fromEmail: '', replyTo: '', bcc: '',
      envioAutomatico: true
    },
    secuenciales: {}
  },
  clientes: [],
  productos: [],
  comprobantes: []
};

function nuevoId() {
  return Date.now().toString(36) + crypto.randomBytes(5).toString('hex');
}

function perfilVacio(nombre) {
  return {
    id: nuevoId(),
    nombre: nombre || 'Mi negocio',
    colores: { primario: '', acento: '' },
    emisor: { ...EMISOR_VACIO },
    firma: { ...FIRMA_VACIA },
    logo: '',
    correo: { nombreRemitente: '', replyTo: '' },
    creado: new Date().toISOString()
  };
}

// Completa los campos que falten para que una base creada con una versión anterior siga sirviendo.
function normalizarPerfil(p) {
  const vacio = perfilVacio(p.nombre);
  return {
    ...vacio,
    ...p,
    colores: { ...vacio.colores, ...p.colores },
    emisor: { ...vacio.emisor, ...p.emisor },
    firma: { ...vacio.firma, ...p.firma },
    correo: { ...vacio.correo, ...p.correo }
  };
}

let datos = null;
let cola = Promise.resolve();

function cargar() {
  if (datos) return datos;
  const existe = fs.existsSync(DB_FILE);
  const leido = existe ? JSON.parse(fs.readFileSync(DB_FILE, 'utf8')) : {};
  const inicial = structuredClone(INICIAL);
  datos = {
    ...inicial,
    ...leido,
    config: {
      ...inicial.config,
      ...leido.config,
      smtp: { ...inicial.config.smtp, ...leido.config?.smtp }
    }
  };
  if (!datos.perfiles.length) datos.perfiles.push(perfilVacio());
  datos.perfiles = datos.perfiles.map(normalizarPerfil);
  if (!existe) escribirSync();
  return datos;
}

// Se escribe en un archivo temporal y luego se renombra: un corte de luz no deja la base a medias.
function escribirSync() {
  const tmp = DB_FILE + '.tmp';
  fs.writeFileSync(tmp, JSON.stringify(datos, null, 2), { mode: 0o600 });
  fs.renameSync(tmp, DB_FILE);
}

function guardar() {
  cola = cola.then(() => escribirSync()).catch(e => console.error('Error guardando base de datos:', e));
  return cola;
}

// La numeración es por RUC + establecimiento + punto de emisión, no por perfil:
// dos marcas con el mismo RUC y la misma serie comparten secuencia y nunca chocan ante el SRI.
function claveSecuencial(ruc, codDoc, estab, ptoEmi) {
  return `${ruc || 'SIN-RUC'}|${codDoc}-${estab}-${ptoEmi}`;
}

function siguienteSecuencial(ruc, codDoc, estab, ptoEmi) {
  const db = cargar();
  const k = claveSecuencial(ruc, codDoc, estab, ptoEmi);
  const n = (db.config.secuenciales[k] || 0) + 1;
  db.config.secuenciales[k] = n;
  escribirSync();
  return n;
}

function rutaDoc(nombre) {
  return path.join(DOCS_DIR, nombre);
}

function dirPerfil(id) {
  const d = path.join(PERFILES_DIR, String(id).replace(/[^a-z0-9]/gi, ''));
  fs.mkdirSync(d, { recursive: true, mode: 0o700 });
  return d;
}

module.exports = { cargar, guardar, siguienteSecuencial, claveSecuencial, rutaDoc, dirPerfil, perfilVacio, nuevoId, PERFILES_DIR };
