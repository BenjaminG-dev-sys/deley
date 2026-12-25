const { XMLParser } = require('fast-xml-parser');
const { ENDPOINTS } = require('./catalogos');

const parser = new XMLParser({
  removeNSPrefix: true,
  ignoreAttributes: true,
  parseTagValue: false,
  trimValues: true,
  isArray: nombre => ['mensaje', 'comprobante', 'autorizacion'].includes(nombre)
});

async function soap(url, cuerpo, ns) {
  const sobre = `<?xml version="1.0" encoding="UTF-8"?><soapenv:Envelope xmlns:soapenv="http://schemas.xmlsoap.org/soap/envelope/" xmlns:ec="${ns}"><soapenv:Header/><soapenv:Body>${cuerpo}</soapenv:Body></soapenv:Envelope>`;
  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 45000);
  try {
    const r = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/xml; charset=utf-8', SOAPAction: '' },
      body: sobre,
      signal: ctrl.signal
    });
    const texto = await r.text();
    if (!texto.includes('Envelope')) {
      if (/Request Rejected/i.test(texto)) throw new Error('El firewall del SRI rechazó la solicitud. Se reintentará automáticamente.');
      throw new Error(`El SRI respondió HTTP ${r.status} sin un mensaje válido. Se reintentará automáticamente.`);
    }
    const datos = parser.parse(texto);
    const falla = datos?.Envelope?.Body?.Fault;
    if (falla) throw new Error(`El SRI tiene una falla interna en su servidor (${String(falla.faultstring || falla.faultcode || 'sin detalle').slice(0, 160)}). No es un error de tu factura; se reintentará automáticamente.`);
    return datos;
  } catch (e) {
    if (e.name === 'AbortError') throw new Error('El SRI no respondió a tiempo. El comprobante queda pendiente y se reintentará automáticamente.');
    if (e.message.startsWith('El SRI') || e.message.startsWith('El firewall')) throw e;
    throw new Error('No se pudo conectar con el SRI: ' + (e.cause?.code || e.message) + '. Se reintentará automáticamente.');
  } finally {
    clearTimeout(t);
  }
}

function mensajes(nodo) {
  const lista = nodo?.mensajes?.mensaje || [];
  return lista.map(m => ({
    identificador: String(m.identificador ?? ''),
    mensaje: String(m.mensaje ?? ''),
    informacionAdicional: String(m.informacionAdicional ?? ''),
    tipo: String(m.tipo ?? '')
  }));
}

async function enviarRecepcion(xmlFirmado, ambiente) {
  const b64 = Buffer.from(xmlFirmado, 'utf8').toString('base64');
  const res = await soap(ENDPOINTS[ambiente].recepcion,
    `<ec:validarComprobante><xml>${b64}</xml></ec:validarComprobante>`,
    'http://ec.gob.sri.ws.recepcion');
  const resp = res?.Envelope?.Body?.validarComprobanteResponse?.RespuestaRecepcionComprobante;
  if (!resp) throw new Error('Respuesta de recepción del SRI no reconocida.');
  const comp = resp.comprobantes?.comprobante?.[0];
  return { estado: String(resp.estado || ''), mensajes: mensajes(comp) };
}

async function consultarAutorizacion(claveAcceso, ambiente) {
  const res = await soap(ENDPOINTS[ambiente].autorizacion,
    `<ec:autorizacionComprobante><claveAccesoComprobante>${claveAcceso}</claveAccesoComprobante></ec:autorizacionComprobante>`,
    'http://ec.gob.sri.ws.autorizacion');
  const resp = res?.Envelope?.Body?.autorizacionComprobanteResponse?.RespuestaAutorizacionComprobante;
  if (!resp) throw new Error('Respuesta de autorización del SRI no reconocida.');
  const lista = resp.autorizaciones?.autorizacion || [];
  if (!lista.length) return { estado: 'EN PROCESO', mensajes: [] };
  const a = lista.find(x => x.estado === 'AUTORIZADO') || lista[0];
  return {
    estado: String(a.estado || ''),
    numeroAutorizacion: String(a.numeroAutorizacion || ''),
    fechaAutorizacion: String(a.fechaAutorizacion || ''),
    ambiente: String(a.ambiente || ''),
    comprobante: String(a.comprobante || ''),
    mensajes: mensajes(a)
  };
}

function xmlAutorizado(aut) {
  return '<?xml version="1.0" encoding="UTF-8"?>' +
    '<autorizacion>' +
    `<estado>${aut.estado}</estado>` +
    `<numeroAutorizacion>${aut.numeroAutorizacion}</numeroAutorizacion>` +
    `<fechaAutorizacion>${aut.fechaAutorizacion}</fechaAutorizacion>` +
    `<ambiente>${aut.ambiente}</ambiente>` +
    `<comprobante><![CDATA[${aut.comprobante.replace(/]]>/g, ']]]]><![CDATA[>')}]]></comprobante>` +
    '<mensajes/>' +
    '</autorizacion>';
}

module.exports = { enviarRecepcion, consultarAutorizacion, xmlAutorizado };
