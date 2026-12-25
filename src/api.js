// API pública (/api/v1) para facturar de forma automática desde otros sistemas.
// Documentación con ejemplos: docs/API.md
const express = require('express');
const db = require('./db');
const emision = require('./emision');
const llaves = require('./llaves');
const perfiles = require('./perfiles');
const { limpiar } = require('./util');
const { TARIFAS_IVA, FORMAS_PAGO } = require('./catalogos');
const { nombreArchivo } = require('./correo');

const error = (status, mensaje) => Object.assign(new Error(mensaje), { status });

const ruta = fn => async (req, res) => {
  try {
    const r = await fn(req, res);
    if (r !== undefined && !res.headersSent) res.json(r);
  } catch (e) {
    if (!res.headersSent) res.status(e.status || 400).json({ error: e.message });
  }
};

function vista(c) {
  return {
    id: c.id,
    referencia: c.referencia || null,
    tipo: c.tipo === '04' ? 'nota-credito' : 'factura',
    numero: c.numero,
    claveAcceso: c.claveAcceso,
    estado: c.estado,
    ambiente: c.ambiente === '2' ? 'produccion' : 'pruebas',
    fechaEmision: c.fechaEmision,
    fechaAutorizacion: c.fechaAutorizacion || null,
    cliente: { identificacion: c.cliente.identificacion, razonSocial: c.cliente.razonSocial, email: c.cliente.email },
    subtotal: c.calc.totales.subtotal,
    iva: c.calc.totales.iva,
    total: c.calc.totales.total,
    facturaId: c.docModificado?.id || null,
    correoEnviado: !!c.correo?.enviado,
    mensajes: c.mensajes || [],
    ultimoError: c.ultimoError || null,
    pdf: `/api/v1/comprobantes/${c.id}/pdf`,
    xml: `/api/v1/comprobantes/${c.id}/xml`
  };
}

const esNumero = v => v !== '' && v !== null && typeof v !== 'boolean' && Number.isFinite(Number(v));

// La pantalla corrige valores raros en silencio porque hay una persona mirando el total.
// Aquí no la hay: un dato dudoso se rechaza antes de gastar un número de factura.
function validarFactura(b) {
  if (!Array.isArray(b.items) || !b.items.length) throw error(400, 'Envía al menos un ítem en "items".');
  b.items.forEach((it, i) => {
    const n = `items[${i}]`;
    if (!limpiar(it?.descripcion)) throw error(400, `${n}: falta "descripcion".`);
    if (!esNumero(it.cantidad) || Number(it.cantidad) <= 0) throw error(400, `${n}: "cantidad" debe ser un número mayor que cero.`);
    if (!esNumero(it.precio) || Number(it.precio) < 0) throw error(400, `${n}: "precio" debe ser un número (sin IVA).`);
    if (it.descuento !== undefined) {
      if (!esNumero(it.descuento) || Number(it.descuento) < 0) throw error(400, `${n}: "descuento" debe ser un valor en dólares.`);
      if (Number(it.descuento) > Number(it.cantidad) * Number(it.precio)) throw error(400, `${n}: el descuento es mayor que el valor de la línea.`);
    }
    if (it.iva !== undefined && !TARIFAS_IVA.some(t => t.codigo === String(it.iva))) {
      throw error(400, `${n}: "iva" usa el código del SRI, no el porcentaje: ${TARIFAS_IVA.map(t => `${t.codigo} = ${t.nombre}`).join(', ')}.`);
    }
  });
  if (b.formaPago !== undefined && !FORMAS_PAGO.some(f => f.codigo === String(b.formaPago))) {
    throw error(400, `"formaPago" no es un código del SRI. Usa uno de: ${FORMAS_PAGO.map(f => f.codigo).join(', ')}.`);
  }
}

function leerReferencia(b) {
  const r = limpiar(b.referencia);
  if (r.length > 100) throw error(400, '"referencia" admite hasta 100 caracteres.');
  return r;
}

const router = express.Router();

router.use((req, res, next) => {
  const llave = (req.headers.authorization || '').replace(/^Bearer\s+/i, '');
  const l = llaves.buscar(llave);
  const perfil = l && perfiles.buscar(l.perfilId);
  if (!perfil) return res.status(401).json({ error: 'Llave de API no válida. Envíala en la cabecera Authorization: Bearer fct_…' });
  l.ultimoUso = new Date().toISOString();
  req.perfil = perfil;
  next();
});

function comprobante(req) {
  const c = db.cargar().comprobantes.find(x => x.id === req.params.id && x.perfilId === req.perfil.id);
  if (!c) throw error(404, 'Comprobante no encontrado.');
  return c;
}

// Con la misma "referencia" se devuelve el comprobante que ya existe: reintentar nunca factura dos veces.
// Entre la búsqueda y el registro no hay ningún await, así que dos peticiones simultáneas tampoco duplican.
async function emitirUnaVez(req, res, tipo, emitir) {
  const referencia = leerReferencia(req.body);
  const previo = referencia && emision.porReferencia(req.perfil.id, tipo, referencia);
  if (previo) return vista(previo);
  const c = await emitir(referencia);
  res.status(201);
  return vista(c);
}

router.get('/estado', (req, res) => {
  const p = perfiles.publico(req.perfil);
  res.json({ negocio: p.nombre, ruc: p.ruc, serie: p.serie, ambiente: p.ambiente === '2' ? 'produccion' : 'pruebas', listo: p.listo });
});

router.post('/facturas', ruta(async (req, res) => {
  req.body ||= {};
  validarFactura(req.body);
  return emitirUnaVez(req, res, '01', referencia => emision.emitirFactura(req.body, req.perfil.id, { referencia }));
}));

router.post('/notas-credito', ruta(async (req, res) => {
  req.body ||= {};
  const fac = db.cargar().comprobantes.find(x => x.id === req.body.facturaId && x.tipo === '01' && x.perfilId === req.perfil.id);
  if (!fac) throw error(404, 'Factura no encontrada. Envía su "id" en "facturaId".');
  // Sin "items" se acredita la factura completa.
  const items = req.body.items ?? fac.calc.items.map((it, indice) => ({ indice, cantidad: it.cantidad }));
  if (!Array.isArray(items)) throw error(400, '"items" debe ser una lista de { indice, cantidad }.');
  return emitirUnaVez(req, res, '04', referencia => emision.emitirNotaCredito({ facturaId: fac.id, items, motivo: req.body.motivo }, req.perfil.id, { referencia }));
}));

router.get('/comprobantes', (req, res) => {
  const { referencia, estado } = req.query;
  const limite = Math.min(200, Math.max(1, Number(req.query.limite) || 50));
  res.json(db.cargar().comprobantes
    .filter(c => c.perfilId === req.perfil.id && (!referencia || c.referencia === referencia) && (!estado || c.estado === estado))
    .slice(0, limite).map(vista));
});

router.get('/comprobantes/:id', ruta(async req => vista(comprobante(req))));

router.get('/comprobantes/:id/pdf', ruta(async (req, res) => {
  const c = comprobante(req);
  const pdf = await emision.obtenerPDF(c);
  res.setHeader('Content-Type', 'application/pdf');
  res.setHeader('Content-Disposition', `inline; filename="${nombreArchivo(c, 'pdf')}"`);
  res.end(pdf);
}));

router.get('/comprobantes/:id/xml', ruta(async (req, res) => {
  const c = comprobante(req);
  res.setHeader('Content-Type', 'application/xml; charset=utf-8');
  res.setHeader('Content-Disposition', `attachment; filename="${nombreArchivo(c, 'xml')}"`);
  res.end(emision.obtenerXML(c));
}));

router.use((req, res) => res.status(404).json({ error: 'Ruta no encontrada. Revisa docs/API.md.' }));

module.exports = router;
