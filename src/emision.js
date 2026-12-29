const fs = require('fs');
const db = require('./db');
const { calcular } = require('./calculos');
const { generarClaveAcceso, construirXml } = require('./xml');
const { firmar } = require('./firma');
const sri = require('./sri');
const { generarRIDE } = require('./ride');
const correo = require('./correo');
const { uid, pad, r2, r6, limpiar, validarIdentificacion, errorCampo, fechaHora, fechaSRI } = require('./util');
const { LIMITE_CONSUMIDOR_FINAL, FORMAS_PAGO } = require('./catalogos');
const perfiles = require('./perfiles');

const enProceso = new Set();
const esperar = ms => new Promise(r => setTimeout(r, ms));

function validarEmisor(e, nombrePerfil) {
  const faltan = [];
  if (!/^\d{13}$/.test(e.ruc || '')) faltan.push('RUC (13 dígitos)');
  if (!limpiar(e.razonSocial)) faltan.push('razón social');
  if (!limpiar(e.dirMatriz)) faltan.push('dirección matriz');
  if (!/^\d{3}$/.test(e.estab || '')) faltan.push('establecimiento (3 dígitos)');
  if (!/^\d{3}$/.test(e.ptoEmi || '')) faltan.push('punto de emisión (3 dígitos)');
  if (faltan.length) throw new Error(`Completa los datos del emisor del perfil "${nombrePerfil || ''}": ` + faltan.join(', ') + '.');
}

function normalizarCliente(cl) {
  const c = {
    tipoId: String(cl?.tipoId || '05'),
    identificacion: limpiar(cl?.identificacion, 20),
    razonSocial: limpiar(cl?.razonSocial, 300).toUpperCase(),
    direccion: limpiar(cl?.direccion, 300),
    email: limpiar(cl?.email, 300),
    telefono: limpiar(cl?.telefono, 30)
  };
  if (c.tipoId === '07') {
    c.identificacion = '9999999999999';
    c.razonSocial = 'CONSUMIDOR FINAL';
  }
  const err = validarIdentificacion(c.tipoId, c.identificacion);
  if (err) throw errorCampo('identificacion', err);
  if (!c.razonSocial) throw errorCampo('razonSocial', 'Ingresa la razón social o nombre del cliente.');
  return c;
}

function adicionales(cliente, extra) {
  const lista = [];
  if (cliente.email) lista.push({ nombre: 'Email', valor: cliente.email });
  if (cliente.telefono) lista.push({ nombre: 'Teléfono', valor: cliente.telefono });
  for (const x of extra || []) if (limpiar(x.nombre) && limpiar(x.valor)) lista.push({ nombre: limpiar(x.nombre, 300), valor: limpiar(x.valor, 300) });
  return lista.slice(0, 15);
}

function armarBorrador(datos, tipo = '01', perfil) {
  if (!perfil) throw new Error('Selecciona el perfil con el que vas a facturar.');
  const emisor = { ...perfil.emisor };
  const cliente = normalizarCliente(datos.cliente);
  const calc = calcular(datos.items);
  if (!calc.items.length) throw errorCampo('descripcion', 'Agrega al menos un ítem con descripción y cantidad.');
  if (calc.totales.total <= 0) throw errorCampo('precio', 'El total del comprobante debe ser mayor que cero.');
  if (tipo === '01' && cliente.tipoId === '07' && calc.totales.total > LIMITE_CONSUMIDOR_FINAL) {
    throw errorCampo('identificacion', `Las facturas a consumidor final no pueden superar USD ${LIMITE_CONSUMIDOR_FINAL}. Identifica al comprador.`);
  }
  let pagos = [];
  if (tipo === '01') {
    const fp = FORMAS_PAGO.find(x => x.codigo === datos.formaPago) ? datos.formaPago : '01';
    pagos = [{ formaPago: fp, total: calc.totales.total, plazo: Number(datos.plazo) > 0 ? Math.round(Number(datos.plazo)) : 0, unidadTiempo: 'dias' }];
  }
  const extra = [...(datos.infoAdicional || [])];
  if (limpiar(datos.observaciones)) extra.push({ nombre: 'Observaciones', valor: datos.observaciones });
  return {
    id: uid(),
    tipo,
    perfilId: perfil.id,
    perfilNombre: perfil.nombre,
    emisor,
    ambiente: emisor.ambiente === '2' ? '2' : '1',
    estab: emisor.estab,
    ptoEmi: emisor.ptoEmi,
    secuencial: 0,
    numero: `${emisor.estab}-${emisor.ptoEmi}-${pad(0, 9)}`,
    claveAcceso: ''.padEnd(49, '0'),
    fechaEmision: new Date().toISOString(),
    cliente,
    calc,
    pagos,
    infoAdicional: adicionales(cliente, extra),
    estado: 'BORRADOR',
    mensajes: [],
    historial: []
  };
}

function registrar(c, evento, detalle) {
  c.historial = c.historial || [];
  c.historial.push({ fecha: new Date().toISOString(), evento, detalle: detalle || '' });
}

function asignarNumero(c) {
  c.secuencial = db.siguienteSecuencial(c.emisor.ruc, c.tipo, c.estab, c.ptoEmi);
  c.numero = `${c.estab}-${c.ptoEmi}-${pad(c.secuencial, 9)}`;
  c.claveAcceso = generarClaveAcceso({
    fecha: new Date(c.fechaEmision), codDoc: c.tipo, ruc: c.emisor.ruc, ambiente: c.ambiente,
    estab: c.estab, ptoEmi: c.ptoEmi, secuencial: c.secuencial
  });
}

function guardarCliente(cliente) {
  if (cliente.tipoId === '07') return;
  const base = db.cargar();
  const existente = base.clientes.find(x => x.identificacion === cliente.identificacion);
  if (existente) Object.assign(existente, { ...cliente, actualizado: new Date().toISOString() });
  else base.clientes.push({ id: uid(), ...cliente, creado: new Date().toISOString() });
}

function firmarComprobante(c) {
  const f = perfiles.obtener(c.perfilId).firma;
  const xml = construirXml(c);
  const firmado = firmar(xml, c.tipo, f.archivo, f.password);
  fs.writeFileSync(db.rutaDoc(`${c.claveAcceso}.xml`), firmado, 'utf8');
  c.xmlFirmado = `${c.claveAcceso}.xml`;
  c.estado = 'FIRMADO';
  registrar(c, 'Firmado', 'XML generado y firmado con XAdES-BES');
}

function perfilListo(perfilId) {
  const p = perfiles.obtener(perfilId);
  validarEmisor(p.emisor, p.nombre);
  if (!p.firma.archivo) throw new Error(`El perfil "${p.nombre}" no tiene firma electrónica (.p12). Súbela en Configuración → Perfiles.`);
  return p;
}

// Busca lo que ya se emitió con la misma referencia externa (número de pedido, venta, etc.).
function porReferencia(perfilId, tipo, referencia) {
  return db.cargar().comprobantes.find(c => c.perfilId === perfilId && c.tipo === tipo && c.referencia === referencia) || null;
}

async function emitirFactura(datos, perfilId, { referencia } = {}) {
  const base = db.cargar();
  const perfil = perfilListo(perfilId);
  const c = armarBorrador(datos, '01', perfil);
  if (referencia) c.referencia = referencia;
  asignarNumero(c);
  registrar(c, 'Creado', `Factura ${c.numero}`);
  firmarComprobante(c);
  guardarCliente(c.cliente);
  base.comprobantes.unshift(c);
  await db.guardar();
  return procesar(c.id);
}

// Cuánto de una línea de la factura ya acreditó una nota de crédito anterior.
// Las notas nuevas guardan el índice de cada línea; las anteriores a este cambio
// se comparan por código, descripción y precio.
function cantidadAcreditada(nc, orig, indice) {
  if (Array.isArray(nc.docModificado?.lineas)) {
    return nc.docModificado.lineas.filter(l => l.indice === indice).reduce((s, l) => s + l.cantidad, 0);
  }
  return nc.calc.items
    .filter(it => it.codigo === orig.codigo && it.descripcion === orig.descripcion && it.precio === orig.precio)
    .reduce((s, it) => s + it.cantidad, 0);
}

async function emitirNotaCredito({ facturaId, items, motivo }, perfilPermitido, { referencia } = {}) {
  const base = db.cargar();
  const fac = base.comprobantes.find(x => x.id === facturaId && x.tipo === '01');
  if (!fac || (perfilPermitido && fac.perfilId !== perfilPermitido)) throw new Error('Factura no encontrada.');
  const perfil = perfilListo(fac.perfilId);
  if (fac.estado !== 'AUTORIZADO') throw new Error('Solo se pueden emitir notas de crédito sobre facturas autorizadas.');
  if (fac.ambiente !== (perfil.emisor.ambiente === '2' ? '2' : '1')) throw new Error('Esta factura se emitió en otro ambiente del SRI, así que no admite una nota de crédito.');
  if (!limpiar(motivo)) throw errorCampo('motivo', 'Indica el motivo de la nota de crédito.');
  const previas = base.comprobantes.filter(x => x.tipo === '04' && x.docModificado?.id === fac.id && !['DEVUELTA', 'NO AUTORIZADO'].includes(x.estado));
  const disponible = fac.calc.items.map((orig, indice) => r6(orig.cantidad - previas.reduce((s, nc) => s + cantidadAcreditada(nc, orig, indice), 0)));
  const pedidas = new Map();
  for (const i of items || []) {
    // Solo vale un número entero o un texto de dígitos: Number(null) daría 0 y acreditaría la primera
    // línea, y textos como "length" pasarían por un ítem que no existe.
    const valor = i?.indice;
    const indice = typeof valor === 'number' || (typeof valor === 'string' && /^\d+$/.test(valor)) ? Number(valor) : NaN;
    if (!Number.isInteger(indice) || !fac.calc.items[indice] || !(Number(i.cantidad) > 0)) continue;
    pedidas.set(indice, r6((pedidas.get(indice) || 0) + Number(i.cantidad)));
  }
  const origen = [];
  const lineas = [...pedidas].map(([indice, pedida]) => {
    const orig = fac.calc.items[indice];
    const cant = Math.min(pedida, disponible[indice]);
    if (cant <= 0) throw new Error(`"${orig.descripcion}" ya se acreditó por completo en otra nota de crédito.`);
    if (pedida > disponible[indice]) throw new Error(`De "${orig.descripcion}" solo quedan ${disponible[indice]} por acreditar.`);
    const prop = cant / orig.cantidad;
    origen.push({ indice, cantidad: cant });
    return { codigo: orig.codigo, codigoAux: orig.codigoAux, descripcion: orig.descripcion, cantidad: cant, precio: orig.precio, descuento: r2(orig.descuento * prop), iva: orig.iva };
  });
  if (!lineas.length) throw new Error('Selecciona al menos un ítem a devolver o anular.');
  const c = armarBorrador({ cliente: fac.cliente, items: lineas }, '04', perfil);
  const acreditado = previas.reduce((s, x) => s + x.calc.totales.total, 0);
  if (r2(acreditado + c.calc.totales.total) > fac.calc.totales.total) {
    throw new Error(`La nota de crédito supera el saldo de la factura (disponible: $${r2(fac.calc.totales.total - acreditado).toFixed(2)}).`);
  }
  c.docModificado = { id: fac.id, numero: fac.numero, fecha: fechaSRI(new Date(fac.fechaEmision)), lineas: origen };
  c.motivo = limpiar(motivo, 300);
  if (referencia) c.referencia = referencia;
  asignarNumero(c);
  registrar(c, 'Creado', `Nota de crédito ${c.numero} sobre factura ${fac.numero}`);
  firmarComprobante(c);
  base.comprobantes.unshift(c);
  await db.guardar();
  return procesar(c.id);
}

async function procesar(id, opciones = {}) {
  const base = db.cargar();
  const c = base.comprobantes.find(x => x.id === id);
  if (!c) throw new Error('Comprobante no encontrado.');
  if (enProceso.has(id)) return c;
  enProceso.add(id);
  try {
    if (opciones.refirmar) {
      if (c.estado === 'NO AUTORIZADO') {
        c.claveAcceso = generarClaveAcceso({
          fecha: new Date(c.fechaEmision), codDoc: c.tipo, ruc: c.emisor.ruc, ambiente: c.ambiente,
          estab: c.estab, ptoEmi: c.ptoEmi, secuencial: c.secuencial
        });
      }
      firmarComprobante(c);
    }
    c.ultimoError = '';
    if (c.estado === 'FIRMADO') {
      const xml = fs.readFileSync(db.rutaDoc(c.xmlFirmado), 'utf8');
      const rec = await sri.enviarRecepcion(xml, c.ambiente);
      // 43: clave ya registrada · 45: secuencial ya registrado · 70: clave en procesamiento.
      // En los tres casos el SRI ya tiene el comprobante: toca consultar la autorización, no reenviar.
      const yaRegistrada = rec.mensajes.some(m => ['43', '45', '70'].includes(m.identificador));
      if (rec.estado === 'RECIBIDA' || yaRegistrada) {
        c.estado = 'RECIBIDA';
        c.mensajes = rec.mensajes;
        registrar(c, 'Recibida por el SRI');
      } else {
        c.estado = 'DEVUELTA';
        c.mensajes = rec.mensajes;
        registrar(c, 'Devuelta por el SRI', rec.mensajes.map(m => `${m.identificador}: ${m.mensaje}`).join(' | '));
        await db.guardar();
        return c;
      }
      await db.guardar();
      await esperar(opciones.espera ?? 2500);
    }
    if (c.estado === 'RECIBIDA' || c.estado === 'EN PROCESO') {
      for (let intento = 0; intento < 3; intento++) {
        const aut = await sri.consultarAutorizacion(c.claveAcceso, c.ambiente);
        if (aut.estado === 'AUTORIZADO') {
          c.estado = 'AUTORIZADO';
          c.numeroAutorizacion = aut.numeroAutorizacion || c.claveAcceso;
          c.fechaAutorizacion = aut.fechaAutorizacion;
          c.fechaAutorizacionTexto = fechaHora(aut.fechaAutorizacion) || aut.fechaAutorizacion;
          c.mensajes = aut.mensajes;
          fs.writeFileSync(db.rutaDoc(`${c.claveAcceso}-autorizado.xml`), sri.xmlAutorizado(aut), 'utf8');
          c.xmlAutorizado = `${c.claveAcceso}-autorizado.xml`;
          registrar(c, 'Autorizado por el SRI', c.numeroAutorizacion);
          break;
        }
        if (aut.estado === 'NO AUTORIZADO' || aut.estado === 'RECHAZADA') {
          c.estado = 'NO AUTORIZADO';
          c.mensajes = aut.mensajes;
          registrar(c, 'No autorizado', aut.mensajes.map(m => `${m.identificador}: ${m.mensaje}`).join(' | '));
          break;
        }
        c.estado = 'EN PROCESO';
        await esperar(3000);
      }
      await db.guardar();
    }
    // Sin correo del cliente (consumidor final) no hay envío que intentar ni fallo que resolver.
    const conDestino = correo.destinatarios(c.cliente.email).length > 0;
    if (c.estado === 'AUTORIZADO' && conDestino && !c.correo?.enviado && !c.correo?.intentado && base.config.smtp.envioAutomatico && base.config.smtp.host) {
      await enviarCorreo(c.id).catch(() => {});
    }
  } catch (e) {
    c.ultimoError = e.message;
    registrar(c, 'Error', e.message);
    await db.guardar();
    if (opciones.lanzar) throw e;
  } finally {
    enProceso.delete(id);
  }
  return c;
}

async function obtenerPDF(c) {
  return generarRIDE(c, perfiles.estilo(c.perfilId));
}

function obtenerXML(c) {
  const archivo = c.xmlAutorizado || c.xmlFirmado;
  if (!archivo) return null;
  return fs.readFileSync(db.rutaDoc(archivo), 'utf8');
}

async function enviarCorreo(id, para) {
  const base = db.cargar();
  const c = base.comprobantes.find(x => x.id === id);
  if (!c) throw new Error('Comprobante no encontrado.');
  if (c.estado !== 'AUTORIZADO') throw new Error('Solo se envían por correo comprobantes autorizados.');
  c.correo = { ...(c.correo || {}), intentado: true };
  try {
    const pdf = await obtenerPDF(c);
    const xml = obtenerXML(c);
    const r = await correo.enviarComprobante({ c, smtp: base.config.smtp, pdf, xml, para, estilo: perfiles.estilo(c.perfilId) });
    c.correo = { enviado: true, intentado: true, fecha: new Date().toISOString(), destinatarios: r.destinatarios, copias: r.copias, error: '' };
    registrar(c, 'Correo enviado', r.destinatarios.join(', ') + (r.copias.length ? ` · copia a ${r.copias.join(', ')}` : ''));
    await db.guardar();
    return c;
  } catch (e) {
    c.correo = { ...(c.correo || {}), enviado: false, intentado: true, fecha: new Date().toISOString(), error: e.message };
    registrar(c, 'Error de correo', e.message);
    await db.guardar();
    throw e;
  }
}

async function previsualizar(datos, tipo = '01', perfil) {
  const c = armarBorrador(datos, tipo, perfil);
  const base = db.cargar();
  c.secuencial = (base.config.secuenciales[db.claveSecuencial(c.emisor.ruc, tipo, c.estab, c.ptoEmi)] || 0) + 1;
  c.numero = `${c.estab}-${c.ptoEmi}-${pad(c.secuencial, 9)}`;
  try {
    c.claveAcceso = generarClaveAcceso({ fecha: new Date(), codDoc: tipo, ruc: c.emisor.ruc, ambiente: c.ambiente, estab: c.estab, ptoEmi: c.ptoEmi, secuencial: c.secuencial });
  } catch (_) {
    c.claveAcceso = '0'.repeat(49);
  }
  return generarRIDE(c, perfiles.estilo(perfil));
}

// PDF de muestra para ver cómo queda el logo y los colores de un perfil.
async function muestraPerfil(perfil) {
  return previsualizar({
    cliente: { tipoId: '04', identificacion: '1790000000001', razonSocial: 'CLIENTE DE EJEMPLO S.A.', direccion: 'Av. Amazonas N00-00, Quito', email: 'cliente@ejemplo.com' },
    items: [
      { codigo: 'SRV-001', descripcion: 'Servicio profesional de ejemplo', cantidad: 2, precio: 25, iva: '4' },
      { codigo: 'PRD-014', descripcion: 'Producto de ejemplo', cantidad: 1, precio: 12.5, descuento: 1, iva: '0' }
    ],
    formaPago: '20',
    observaciones: 'Gracias por su compra'
  }, '01', perfil);
}

let trabajador = null;
function iniciarTrabajador(intervaloMs = 120000) {
  if (trabajador) return;
  trabajador = setInterval(async () => {
    const base = db.cargar();
    const limite = Date.now() - 72 * 3600 * 1000;
    const pendientes = base.comprobantes.filter(c => ['FIRMADO', 'RECIBIDA', 'EN PROCESO'].includes(c.estado) && new Date(c.fechaEmision).getTime() > limite);
    for (const c of pendientes) await procesar(c.id, { espera: 2000 });
  }, intervaloMs);
}

module.exports = { porReferencia, emitirFactura, emitirNotaCredito, procesar, obtenerPDF, obtenerXML, enviarCorreo, previsualizar, muestraPerfil, iniciarTrabajador };
