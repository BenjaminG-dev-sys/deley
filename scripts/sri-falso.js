// Imitación mínima de los web services del SRI para desarrollar y probar sin conexión ni RUC real.
// No valida firmas ni XSD: antes de publicar un cambio en el XML pruébalo también contra celcer.sri.gob.ec.
const http = require('http');
const forge = require('node-forge');
const { ENDPOINTS } = require('../src/catalogos');

const sobre = cuerpo => `<?xml version="1.0"?><soap:Envelope xmlns:soap="http://schemas.xmlsoap.org/soap/envelope/"><soap:Body>${cuerpo}</soap:Body></soap:Envelope>`;

// "devolver" es un mensaje del SRI ({ identificador, mensaje }) para simular un rechazo en recepción.
async function iniciarSriFalso() {
  const recibidos = new Map();
  const estado = { devolver: null, envios: 0, recibidos };
  const servidor = http.createServer((req, res) => {
    let cuerpo = '';
    req.on('data', d => { cuerpo += d; });
    req.on('end', () => {
      res.setHeader('Content-Type', 'text/xml; charset=utf-8');
      if (cuerpo.includes('validarComprobante')) {
        estado.envios++;
        const xml = Buffer.from(cuerpo.match(/<xml>(.*?)<\/xml>/s)[1], 'base64').toString('utf8');
        const clave = xml.match(/<claveAcceso>(\d{49})</)[1];
        const m = estado.devolver;
        if (!m) recibidos.set(clave, xml);
        return res.end(sobre(`<ns2:validarComprobanteResponse xmlns:ns2="http://ec.gob.sri.ws.recepcion"><RespuestaRecepcionComprobante><estado>${m ? 'DEVUELTA' : 'RECIBIDA'}</estado><comprobantes>${m ? `<comprobante><claveAcceso>${clave}</claveAcceso><mensajes><mensaje><identificador>${m.identificador}</identificador><mensaje>${m.mensaje}</mensaje><tipo>ERROR</tipo></mensaje></mensajes></comprobante>` : ''}</comprobantes></RespuestaRecepcionComprobante></ns2:validarComprobanteResponse>`));
      }
      const clave = cuerpo.match(/<claveAccesoComprobante>(\d+)</)[1];
      const xml = recibidos.get(clave);
      res.end(sobre(`<ns2:autorizacionComprobanteResponse xmlns:ns2="http://ec.gob.sri.ws.autorizacion"><RespuestaAutorizacionComprobante><claveAccesoConsultada>${clave}</claveAccesoConsultada><autorizaciones>${xml ? `<autorizacion><estado>AUTORIZADO</estado><numeroAutorizacion>${clave}</numeroAutorizacion><fechaAutorizacion>${new Date().toISOString()}</fechaAutorizacion><ambiente>PRUEBAS</ambiente><comprobante><![CDATA[${xml}]]></comprobante><mensajes/></autorizacion>` : ''}</autorizaciones></RespuestaAutorizacionComprobante></ns2:autorizacionComprobanteResponse>`));
    });
  });
  await new Promise(r => servidor.listen(0, '127.0.0.1', r));
  const url = `http://127.0.0.1:${servidor.address().port}`;
  for (const a of ['1', '2']) ENDPOINTS[a] = { recepcion: url, autorizacion: url };
  return { estado, cerrar: () => { servidor.closeAllConnections(); servidor.close(); } };
}

// Certificado autofirmado de juguete: abre y firma, pero el SRI real lo rechazaría.
function firmaDePrueba(password, llave = forge.pki.rsa.generateKeyPair(2048)) {
  const cert = forge.pki.createCertificate();
  cert.publicKey = llave.publicKey;
  cert.serialNumber = '01';
  cert.validity.notBefore = new Date(Date.now() - 864e5);
  cert.validity.notAfter = new Date(Date.now() + 365 * 864e5);
  const quien = [{ name: 'commonName', value: 'FIRMA DE PRUEBA' }, { name: 'organizationName', value: 'DeLey demo' }, { name: 'countryName', value: 'EC' }];
  cert.setSubject(quien);
  cert.setIssuer(quien);
  cert.setExtensions([{ name: 'keyUsage', digitalSignature: true, nonRepudiation: true }]);
  cert.sign(llave.privateKey, forge.md.sha256.create());
  const p12 = forge.pkcs12.toPkcs12Asn1(llave.privateKey, [cert], password, { algorithm: '3des' });
  return Buffer.from(forge.asn1.toDer(p12).getBytes(), 'binary');
}

module.exports = { iniciarSriFalso, firmaDePrueba };
