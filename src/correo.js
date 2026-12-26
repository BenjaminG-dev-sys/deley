const path = require('path');
const nodemailer = require('nodemailer');
const { f2, fechaSRI } = require('./util');
const { PROYECTO, derivarPaleta } = require('./marca');

const NOMBRE_DOC = { '01': 'Factura', '04': 'Nota de crédito' };

function h(t) {
  return String(t ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

// Si hay logo va incrustado; si no, se escribe el nombre comercial.
function cabeceraLogo(logoSrc, nombre, color) {
  if (logoSrc) return `<img src="${logoSrc}" width="170" alt="${h(nombre)}" style="display:block;width:170px;max-width:170px;height:auto;border:0;">`;
  return `<span style="font-size:20px;font-weight:800;letter-spacing:.02em;color:${color};">${h(nombre)}</span>`;
}

function adjuntoLogo(ruta) {
  return ruta ? [{ filename: 'logo' + path.extname(ruta), path: ruta, cid: 'logo-marca' }] : [];
}

function transporte(smtp) {
  if (!smtp.host || !smtp.user) throw new Error('Configura el servidor de correo (SMTP) en Configuración, pestaña Correo de salida.');
  return nodemailer.createTransport({
    host: smtp.host,
    port: Number(smtp.port) || 465,
    secure: !!smtp.secure,
    auth: { user: smtp.user, pass: smtp.pass },
    tls: { minVersion: 'TLSv1.2' }
  });
}

// Un solo buzón para todos los perfiles: cambia el nombre visible, no la dirección.
// "Marca 1" <facturacion@dominio>, "Marca 2" <facturacion@dominio>, …
function remitente(smtp, emisor, perfil) {
  const nombre = perfil?.correo?.nombreRemitente || emisor?.nombreComercial || emisor?.razonSocial || smtp.fromName || 'Facturación';
  const address = smtp.fromEmail || smtp.user;
  if (destinatarios(address)[0] !== address) throw new Error('Falta la dirección que verán tus clientes. Escribe un correo completo en Correo remitente.');
  return { name: nombre.replace(/"/g, ''), address };
}

// Los errores de red llegan en inglés y con jerga; el dueño del negocio necesita saber qué revisar.
function explicarError(e) {
  if (e.code === 'EAUTH') return new Error('El servidor de correo no aceptó el usuario o la contraseña. Revísalos en Correo de salida.');
  if (['ECONNECTION', 'ESOCKET', 'ETIMEDOUT', 'EDNS', 'ECONNREFUSED', 'ENOTFOUND'].includes(e.code)) return new Error('No se pudo conectar con el servidor de correo. Revisa el servidor, el puerto y SSL/TLS en Correo de salida.');
  return e;
}

function destinatarios(texto) {
  return String(texto || '').split(/[;,\s]+/).map(x => x.trim()).filter(x => /^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(x));
}

function plantilla(c, logoSrc, estilo) {
  if (logoSrc === undefined) logoSrc = estilo?.logo ? 'cid:logo-marca' : '';
  const { texto: pri, relleno, acento: acc } = estilo;
  const e = c.emisor;
  const doc = NOMBRE_DOC[c.tipo];
  // En el ambiente de pruebas nada tiene validez tributaria: el cliente debe leerlo en el asunto y en el texto.
  const prueba = c.ambiente !== '2';
  const asunto = `${prueba ? '[PRUEBA] ' : ''}${doc} electrónica No. ${c.numero} de ${e.nombreComercial || e.razonSocial}`;
  const aviso = 'Este es un comprobante de prueba, sin validez tributaria. No lo use para declarar ni para pagar.';
  const filas = [
    ['Comprobante', `${doc.toUpperCase()} ${c.numero}`],
    ['Fecha de emisión', fechaSRI(new Date(c.fechaEmision))],
    ['Cliente', c.cliente.razonSocial],
    ['Identificación', c.cliente.identificacion],
    ...(c.tipo === '04' ? [['Factura modificada', c.docModificado.numero], ['Motivo', c.motivo]] : []),
    ['Ambiente', c.ambiente === '2' ? 'Producción' : 'Pruebas']
  ];
  const filasHtml = filas.map(([k, v]) => `
              <tr>
                <td style="padding:7px 0;font-size:13px;color:#6D6E71;width:42%;vertical-align:top;">${h(k)}</td>
                <td style="padding:7px 0;font-size:13px;color:#231F20;font-weight:600;vertical-align:top;">${h(v)}</td>
              </tr>`).join('');

  const html = `<!doctype html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<meta name="color-scheme" content="light">
<title>${h(asunto)}</title>
</head>
<body style="margin:0;padding:0;background:#EEF2F6;font-family:Segoe UI,Helvetica,Arial,sans-serif;">
  <div style="display:none;max-height:0;overflow:hidden;">${h(doc)} ${h(c.numero)} por $${f2(c.calc.totales.total)} ${prueba ? 'de prueba, sin validez tributaria' : 'autorizada por el SRI. Adjuntamos PDF y XML'}.</div>
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#EEF2F6;padding:28px 12px;">
    <tr><td align="center">
      <table role="presentation" width="600" cellpadding="0" cellspacing="0" style="width:100%;max-width:600px;background:#FFFFFF;border-radius:14px;overflow:hidden;border:1px solid #DDE3EA;">
        <tr>
          <td style="padding:24px 28px 18px 28px;">
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0">
              <tr>
                <td style="vertical-align:middle;">${cabeceraLogo(logoSrc, e.nombreComercial || e.razonSocial, pri)}</td>
                <td align="right" style="vertical-align:middle;font-size:13px;color:${pri};font-weight:700;">${prueba ? 'Comprobante<br>de prueba' : 'Comprobante<br>electrónico'}</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr><td style="height:4px;line-height:4px;font-size:0;background:${relleno};border-bottom:2px solid ${acc};">&nbsp;</td></tr>
        <tr>
          <td style="padding:28px 28px 8px 28px;">
            <p style="margin:0 0 14px 0;font-size:16px;color:#231F20;">Estimado(a) <strong>${h(c.cliente.razonSocial)}</strong>,</p>
            <p style="margin:0 0 22px 0;font-size:14px;line-height:1.6;color:#4A4B4F;">
              <strong>${h(e.razonSocial || e.nombreComercial)}</strong> le ha emitido una <strong>${h(doc.toLowerCase())} electrónica</strong> ${prueba ? 'de prueba' : 'autorizada por el Servicio de Rentas Internas (SRI)'}. Adjuntamos la representación impresa (RIDE) en PDF y el archivo XML${prueba ? '' : ', que es el comprobante con validez tributaria'}.
            </p>${prueba ? `
            <p style="margin:0 0 22px 0;padding:12px 14px;font-size:14px;line-height:1.5;color:#231F20;background:#FFF4CC;border:1px solid #D9B84A;"><strong>${aviso}</strong></p>` : ''}
            <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#F5F8FB;border:1px solid #E1E7EE;border-radius:12px;">
              <tr>
                <td style="padding:18px 20px 6px 20px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0">${filasHtml}
                  </table>
                </td>
              </tr>
              <tr>
                <td style="padding:6px 20px 18px 20px;">
                  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="border-top:1px solid #DDE3EA;">
                    <tr>
                      <td style="padding-top:14px;font-size:13px;color:#6D6E71;">${c.tipo === '04' ? 'Valor modificado' : 'Valor total'}</td>
                      <td align="right" style="padding-top:14px;font-size:26px;font-weight:800;color:${pri};letter-spacing:-.02em;">$${f2(c.calc.totales.total)}</td>
                    </tr>
                  </table>
                </td>
              </tr>
            </table>
            <p style="margin:22px 0 6px 0;font-size:13px;color:#6D6E71;font-weight:700;">Número de autorización y clave de acceso</p>
            <p style="margin:0 0 22px 0;font-family:Consolas,Menlo,monospace;font-size:12px;color:#231F20;word-break:break-all;background:#F5F8FB;border-radius:8px;padding:10px 12px;">${h(c.numeroAutorizacion || c.claveAcceso)}</p>
${prueba ? '' : `            <p style="margin:0 0 24px 0;font-size:13px;line-height:1.6;color:#4A4B4F;">
              Puede verificar la validez de este comprobante en <a href="https://srienlinea.sri.gob.ec/comprobantes-electronicos-internet/publico/validezComprobantes.jsf" style="color:${pri};font-weight:600;">SRI en línea, Validez de comprobantes</a>, usando la clave de acceso.
            </p>`}
            <table role="presentation" cellpadding="0" cellspacing="0" style="margin-bottom:26px;">
              <tr>
                <td style="background:#FFFFFF;border:1px solid #DDE3EA;border-radius:8px;padding:10px 14px;font-size:12px;color:#231F20;">${h(nombreArchivo(c, 'pdf'))}</td>
                <td style="width:8px;"></td>
                <td style="background:#FFFFFF;border:1px solid #DDE3EA;border-radius:8px;padding:10px 14px;font-size:12px;color:#231F20;">${h(nombreArchivo(c, 'xml'))}</td>
              </tr>
            </table>
          </td>
        </tr>
        <tr>
          <td style="background:#14181E;padding:22px 28px;">
            <p style="margin:0 0 4px 0;font-size:13px;font-weight:700;color:#FFFFFF;">${h(e.razonSocial || e.nombreComercial)}</p>
            <p style="margin:0 0 10px 0;font-size:12px;line-height:1.6;color:#AEB4BC;">
              RUC ${h(e.ruc)}${e.dirMatriz ? ' · ' + h(e.dirMatriz) : ''}<br>
              ${[e.telefono, e.email, e.web].filter(Boolean).map(h).join(' · ')}
            </p>
            <p style="margin:0;font-size:11px;line-height:1.5;color:#AEB4BC;">Este mensaje fue generado automáticamente por el sistema de facturación electrónica. Si tiene preguntas sobre este comprobante, responda a este correo.</p>
          </td>
        </tr>
      </table>
    </td></tr>
  </table>
</body>
</html>`;

  const text = [
    `Estimado(a) ${c.cliente.razonSocial}:`,
    '',
    `${e.razonSocial || e.nombreComercial} le ha emitido una ${doc.toLowerCase()} electrónica ${prueba ? 'de prueba' : 'autorizada por el SRI'}.`,
    ...(prueba ? [aviso] : []),
    '',
    ...filas.map(([k, v]) => `${k}: ${v}`),
    `${c.tipo === '04' ? 'Valor modificado' : 'Valor total'}: $${f2(c.calc.totales.total)}`,
    `Número de autorización: ${c.numeroAutorizacion || c.claveAcceso}`,
    '',
    'Adjuntamos el RIDE (PDF) y el comprobante electrónico (XML).',
    '',
    `${e.razonSocial || e.nombreComercial} · RUC ${e.ruc}`,
    [e.telefono, e.email, e.web].filter(Boolean).join(' · ')
  ].join('\n');

  return { asunto, html, text };
}

function nombreArchivo(c, ext) {
  return `${c.tipo === '04' ? 'NOTA_CREDITO' : 'FACTURA'}_${c.numero}.${ext}`;
}

async function enviarComprobante({ c, smtp, pdf, xml, para, estilo }) {
  let lista = destinatarios(para || c.cliente.email);
  let copias = [...new Set(destinatarios(smtp.bcc).map(x => x.toLowerCase()))].filter(x => !lista.map(y => y.toLowerCase()).includes(x));
  if (!lista.length) {
    if (!copias.length) throw new Error('El cliente no tiene un correo electrónico válido.');
    lista = copias;
    copias = [];
  }
  const { asunto, html, text } = plantilla(c, undefined, estilo);
  const perfil = estilo?.perfil;
  const t = transporte(smtp);
  const info = await t.sendMail({
    from: remitente(smtp, c.emisor, perfil),
    to: lista.join(', '),
    bcc: copias.join(', ') || undefined,
    replyTo: perfil?.correo?.replyTo || c.emisor.email || smtp.replyTo || undefined,
    subject: asunto,
    text,
    html,
    attachments: [
      { filename: nombreArchivo(c, 'pdf'), content: pdf, contentType: 'application/pdf' },
      { filename: nombreArchivo(c, 'xml'), content: xml, contentType: 'application/xml' },
      ...adjuntoLogo(estilo?.logo)
    ],
    headers: { 'X-Clave-Acceso': c.claveAcceso }
  }).catch(e => { throw explicarError(e); });
  return { messageId: info.messageId, destinatarios: lista, copias };
}

async function probarSmtp(smtp, para) {
  const { texto } = derivarPaleta().documento;
  const t = transporte(smtp);
  await t.verify().catch(e => { throw explicarError(e); });
  if (!para) return { ok: true };
  await t.sendMail({
    from: remitente(smtp, null, null),
    to: para,
    replyTo: smtp.replyTo || undefined,
    subject: `Prueba de correo · ${PROYECTO.nombre}`,
    text: 'El servidor de correo está configurado correctamente. Las facturas autorizadas se enviarán desde esta cuenta.',
    html: `<div style="font-family:Segoe UI,Arial,sans-serif;padding:24px;"><h2 style="color:${texto};">Correo configurado correctamente</h2><p>Todos los perfiles enviarán sus comprobantes desde <strong>${h(smtp.fromEmail || smtp.user)}</strong>, cada uno con su propio nombre de remitente.</p></div>`
  });
  return { ok: true, enviado: true };
}

module.exports = { plantilla, enviarComprobante, probarSmtp, nombreArchivo, destinatarios };
