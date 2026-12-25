// Llaves de la API: permiten que una tienda en línea, un POS o un script facture sin iniciar sesión.
// Cada llave pertenece a un perfil. Se muestra una sola vez; en la base queda solo su hash.
const crypto = require('crypto');
const db = require('./db');
const { limpiar, errorCampo } = require('./util');

const PREFIJO = 'fct_';
const hash = llave => crypto.createHash('sha256').update(llave).digest('hex');

function publica(l) {
  return { id: l.id, nombre: l.nombre, pista: l.pista, creada: l.creada, ultimoUso: l.ultimoUso || '' };
}

function lista(perfilId) {
  return db.cargar().llaves.filter(l => l.perfilId === perfilId).map(publica);
}

function crear(perfilId, nombre) {
  const n = limpiar(nombre, 60);
  if (!n) throw errorCampo('nombre', 'Ponle un nombre a la llave para reconocerla después. Por ejemplo: Tienda en línea.');
  const llave = PREFIJO + crypto.randomBytes(32).toString('base64url');
  const l = { id: db.nuevoId(), perfilId, nombre: n, hash: hash(llave), pista: llave.slice(0, 8), creada: new Date().toISOString() };
  db.cargar().llaves.push(l);
  return { ...publica(l), llave };
}

function eliminar(perfilId, id) {
  const base = db.cargar();
  const antes = base.llaves.length;
  base.llaves = base.llaves.filter(l => !(l.id === id && l.perfilId === perfilId));
  if (base.llaves.length === antes) throw new Error('Llave no encontrada.');
}

function buscar(llave) {
  if (!String(llave).startsWith(PREFIJO)) return null;
  const h = hash(llave);
  return db.cargar().llaves.find(l => l.hash === h) || null;
}

module.exports = { lista, crear, eliminar, buscar };
