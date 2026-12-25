const fs = require('fs');
const forge = require('node-forge');
const { signInvoiceXml, signCreditNoteXml } = require('ec-sri-invoice-signer');
const { errorCampo } = require('./util');

function leerCertificado(p12Buffer, password) {
  let p12;
  try {
    const asn1 = forge.asn1.fromDer(forge.util.createBuffer(p12Buffer.toString('binary')));
    p12 = forge.pkcs12.pkcs12FromAsn1(asn1, false, password || '');
  } catch (e) {
    throw errorCampo('password', 'No se pudo abrir la firma electrónica: la contraseña es incorrecta o el archivo no es un .p12 válido.');
  }
  const bolsas = p12.getBags({ bagType: forge.pki.oids.certBag })[forge.pki.oids.certBag] || [];
  const llaves = (p12.getBags({ bagType: forge.pki.oids.pkcs8ShroudedKeyBag })[forge.pki.oids.pkcs8ShroudedKeyBag] || [])
    .concat(p12.getBags({ bagType: forge.pki.oids.keyBag })[forge.pki.oids.keyBag] || []);
  if (!llaves.length) throw new Error('El archivo .p12 no contiene una llave privada.');
  const certs = bolsas.map(b => b.cert).filter(Boolean);
  const cert = certs.find(c => {
    const ku = c.getExtension('keyUsage');
    return ku && (ku.digitalSignature || ku.nonRepudiation);
  }) || certs.find(c => !c.getExtension('basicConstraints')?.cA) || certs[0];
  if (!cert) throw new Error('El archivo .p12 no contiene un certificado.');
  const attr = (entidad, ...nombres) => {
    for (const n of nombres) {
      const a = entidad.getField(n);
      if (a) return a.value;
    }
    return '';
  };
  return {
    titular: attr(cert.subject, 'CN', 'O'),
    emisor: attr(cert.issuer, 'O', 'CN'),
    validoDesde: cert.validity.notBefore.toISOString(),
    validoHasta: cert.validity.notAfter.toISOString(),
    serie: cert.serialNumber
  };
}

function firmar(xml, tipo, rutaP12, password) {
  if (!rutaP12 || !fs.existsSync(rutaP12)) throw new Error('No hay firma electrónica cargada. Súbela en Configuración → Perfiles → Firma electrónica.');
  const p12 = fs.readFileSync(rutaP12);
  const opciones = { pkcs12Password: password || '' };
  try {
    return tipo === '04' ? signCreditNoteXml(xml, p12, opciones) : signInvoiceXml(xml, p12, opciones);
  } catch (e) {
    throw new Error('Error al firmar el comprobante: ' + e.message);
  }
}

module.exports = { leerCertificado, firmar };
