const PDFDocument = require('pdfkit');
const bwipjs = require('bwip-js');
const { f2, fq, fechaSRI } = require('./util');
const { FORMAS_PAGO, TIPOS_DOC } = require('./catalogos');
const { PROYECTO } = require('./marca');

// Neutros fijos del documento. Los colores y el logo del negocio llegan en "estilo"
// (src/perfiles.js → estilo()).
const GRIS = '#6D6E71';
const GRIS_CLARO = '#939598';
const TINTA = '#231F20';
const LINEA = '#D5D9DE';
const FONDO = '#F3F6F9';

// Sin logo: en la vista previa se dibuja el espacio reservado; en un comprobante real, el nombre comercial.
function dibujarLogo(doc, x, y, nombre, color, ruta, esVistaPrevia) {
  if (ruta) {
    try { doc.image(ruta, x, y, { fit: [230, 92], align: 'left', valign: 'center' }); return; } catch (_) { /* cae al texto */ }
  }
  if (esVistaPrevia) {
    doc.save().lineWidth(1).dash(4, { space: 3 }).strokeColor(GRIS_CLARO).roundedRect(x, y + 6, 230, 80, 8).stroke().undash().restore();
    doc.font('Helvetica-Bold').fontSize(11).fillColor(GRIS_CLARO).text('ESPACIO PARA LOGO', x, y + 36, { width: 230, align: 'center', characterSpacing: 1.5 });
    doc.font('Helvetica').fontSize(7.5).text('PNG o JPG · proporción 5:2 · fondo blanco o transparente', x, y + 52, { width: 230, align: 'center' });
    return;
  }
  doc.font('Helvetica-Bold').fontSize(22).fillColor(color).text(nombre || '', x, y + 30, { width: 250, height: 60, ellipsis: true });
}

function caja(doc, x, y, w, h) {
  doc.save().lineWidth(0.8).strokeColor(LINEA).roundedRect(x, y, w, h, 6).stroke().restore();
}

function etiquetaValor(doc, x, y, w, etiqueta, valor, opciones = {}) {
  doc.font('Helvetica-Bold').fontSize(opciones.size || 7.5).fillColor(GRIS).text(etiqueta, x, y, { width: w, continued: !!valor && !opciones.bloque });
  if (valor) {
    if (opciones.bloque) {
      doc.font('Helvetica').fontSize(opciones.size || 7.5).fillColor(TINTA).text(valor, x, doc.y, { width: w });
    } else {
      doc.font('Helvetica').fillColor(TINTA).text(' ' + valor);
    }
  }
  return doc.y;
}

async function codigoBarras(texto) {
  return bwipjs.toBuffer({ bcid: 'code128', text: texto, scale: 2, height: 11, includetext: false, paddingwidth: 0, paddingheight: 0 });
}

async function generarRIDE(c, estilo) {
  const { relleno: RELLENO, sobreRelleno: SOBRE, texto: COLOR, acento: ACENTO } = estilo;
  const doc = new PDFDocument({ size: 'A4', margin: 32, bufferPages: true, info: { Title: `${TIPOS_DOC[c.tipo]} ${c.numero}`, Author: c.emisor.razonSocial, Creator: PROYECTO.nombre } });
  const partes = [];
  doc.on('data', d => partes.push(d));
  const fin = new Promise(res => doc.on('end', () => res(Buffer.concat(partes))));

  const e = c.emisor;
  const M = 32;
  const W = doc.page.width - M * 2;
  const autorizado = c.estado === 'AUTORIZADO';

  dibujarLogo(doc, M, M, e.nombreComercial || e.razonSocial, COLOR, estilo.logo, c.estado === 'BORRADOR');

  const xd = M + 272;
  const wd = W - 272;
  const yd = M;
  doc.font('Helvetica-Bold').fontSize(11).fillColor(TINTA).text(`R.U.C.: ${e.ruc || 'SIN COMPLETAR'}`, xd + 12, yd + 12, { width: wd - 24 });
  doc.save().roundedRect(xd + 12, yd + 32, wd - 24, 24, 4).fill(RELLENO).restore();
  doc.font('Helvetica-Bold').fontSize(13).fillColor(SOBRE).text(TIPOS_DOC[c.tipo], xd + 12, yd + 38, { width: wd - 24, align: 'center', characterSpacing: 1.5 });
  doc.font('Helvetica-Bold').fontSize(10).fillColor(TINTA).text(`No. ${c.numero}`, xd + 12, yd + 64, { width: wd - 24 });
  let y = yd + 82;
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GRIS).text('NÚMERO DE AUTORIZACIÓN', xd + 12, y);
  doc.font('Courier').fontSize(7.6).fillColor(TINTA).text(autorizado ? c.numeroAutorizacion : 'PENDIENTE DE AUTORIZACIÓN', xd + 12, doc.y + 2, { width: wd - 24 });
  y = doc.y + 6;
  y = etiquetaValor(doc, xd + 12, y, wd - 24, 'FECHA Y HORA DE AUTORIZACIÓN:', autorizado ? c.fechaAutorizacionTexto : 'PENDIENTE') + 3;
  y = etiquetaValor(doc, xd + 12, y, wd - 24, 'AMBIENTE:', c.ambiente === '2' ? 'PRODUCCIÓN' : 'PRUEBAS') + 3;
  y = etiquetaValor(doc, xd + 12, y, wd - 24, 'EMISIÓN:', 'NORMAL') + 6;
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GRIS).text('CLAVE DE ACCESO', xd + 12, y);
  y = doc.y + 3;
  const barras = await codigoBarras(c.claveAcceso);
  doc.image(barras, xd + 12, y, { width: wd - 24, height: 34 });
  y += 37;
  doc.font('Courier').fontSize(7.2).fillColor(TINTA).text(c.claveAcceso, xd + 12, y, { width: wd - 24, align: 'center' });
  const altoDer = doc.y + 10 - yd;
  caja(doc, xd, yd, wd, altoDer);

  let ye = M + 104;
  const we = 262;
  doc.font('Helvetica-Bold').fontSize(10).fillColor(TINTA).text(e.razonSocial || 'RAZÓN SOCIAL SIN COMPLETAR', M + 12, ye + 12, { width: we - 24 });
  if (e.nombreComercial && e.nombreComercial !== e.razonSocial) {
    doc.font('Helvetica').fontSize(8.5).fillColor(COLOR).text(e.nombreComercial, M + 12, doc.y + 2, { width: we - 24 });
  }
  let yy = doc.y + 8;
  yy = etiquetaValor(doc, M + 12, yy, we - 24, 'Dirección Matriz:', e.dirMatriz) + 4;
  if (e.dirEstablecimiento && e.dirEstablecimiento !== e.dirMatriz) yy = etiquetaValor(doc, M + 12, yy, we - 24, 'Dirección Sucursal:', e.dirEstablecimiento) + 4;
  if (e.contribuyenteEspecial) yy = etiquetaValor(doc, M + 12, yy, we - 24, 'Contribuyente Especial Nro.:', e.contribuyenteEspecial) + 4;
  yy = etiquetaValor(doc, M + 12, yy, we - 24, 'OBLIGADO A LLEVAR CONTABILIDAD:', e.obligadoContabilidad) + 4;
  if (e.agenteRetencion) yy = etiquetaValor(doc, M + 12, yy, we - 24, 'Agente de Retención Resolución No.:', e.agenteRetencion) + 4;
  if (e.rimpe) {
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(COLOR).text(e.rimpe, M + 12, yy, { width: we - 24 });
    yy = doc.y + 4;
  }
  const altoIzq = Math.max(yy + 8 - ye, yd + altoDer - ye);
  caja(doc, M, ye, we, altoIzq);
  doc.save().rect(M, ye + 10, 3, 26).fill(ACENTO).restore();

  y = Math.max(ye + altoIzq, yd + altoDer) + 12;
  const yc = y;
  const col = W / 2;
  doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GRIS).text('Razón Social / Nombres y Apellidos:', M + 12, y + 10, { width: col - 20 });
  doc.font('Helvetica-Bold').fontSize(9).fillColor(TINTA).text(c.cliente.razonSocial, M + 12, doc.y + 1, { width: col + 60 });
  let y1 = doc.y + 5;
  y1 = etiquetaValor(doc, M + 12, y1, col + 60, 'Dirección:', c.cliente.direccion || 'No registrada') + 2;
  let y2 = y + 10;
  y2 = etiquetaValor(doc, M + col + 70, y2, col - 82, 'Identificación:', c.cliente.identificacion) + 4;
  y2 = etiquetaValor(doc, M + col + 70, y2, col - 82, 'Fecha Emisión:', fechaSRI(new Date(c.fechaEmision))) + 4;
  if (c.cliente.telefono) y2 = etiquetaValor(doc, M + col + 70, y2, col - 82, 'Teléfono:', c.cliente.telefono) + 4;
  let yNC = Math.max(y1, y2);
  if (c.tipo === '04') {
    doc.save().moveTo(M + 12, yNC + 2).lineTo(M + W - 12, yNC + 2).lineWidth(0.5).strokeColor(LINEA).stroke().restore();
    yNC += 8;
    let a = etiquetaValor(doc, M + 12, yNC, col - 20, 'Comprobante que se modifica:', `FACTURA ${c.docModificado.numero}`);
    let b = etiquetaValor(doc, M + col + 70, yNC, col - 82, 'Fecha Emisión (Comprobante a modificar):', c.docModificado.fecha);
    yNC = Math.max(a, b) + 4;
    yNC = etiquetaValor(doc, M + 12, yNC, W - 24, 'Razón de Modificación:', c.motivo) + 2;
  }
  const altoCli = yNC + 8 - yc;
  caja(doc, M, yc, W, altoCli);
  y = yc + altoCli + 12;

  const cols = [
    { t: 'Cód. Principal', w: 70, a: 'left' },
    { t: 'Cant.', w: 50, a: 'right' },
    { t: 'Descripción', w: W - 70 - 50 - 70 - 60 - 70, a: 'left' },
    { t: 'Precio Unitario', w: 70, a: 'right' },
    { t: 'Descuento', w: 60, a: 'right' },
    { t: 'Precio Total', w: 70, a: 'right' }
  ];

  const encabezado = () => {
    doc.save().roundedRect(M, y, W, 20, 4).fill(RELLENO).restore();
    let x = M;
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(SOBRE);
    for (const cl of cols) {
      doc.text(cl.t, x + 5, y + 6.5, { width: cl.w - 10, align: cl.a });
      x += cl.w;
    }
    y += 20;
  };
  encabezado();

  c.calc.items.forEach((it, i) => {
    const desc = it.detalle ? `${it.descripcion}\n${it.detalle}` : it.descripcion;
    doc.font('Helvetica').fontSize(8);
    const h = Math.max(18, doc.heightOfString(desc, { width: cols[2].w - 10 }) + 9);
    if (y + h > doc.page.height - 60) {
      doc.addPage();
      y = M;
      encabezado();
    }
    if (i % 2 === 1) doc.save().rect(M, y, W, h).fill(FONDO).restore();
    const vals = [it.codigo, fq(it.cantidad), desc, fq(it.precio), f2(it.descuento), f2(it.base)];
    let x = M;
    cols.forEach((cl, j) => {
      doc.font('Helvetica').fontSize(8).fillColor(TINTA).text(vals[j], x + 5, y + 5, { width: cl.w - 10, align: cl.a });
      x += cl.w;
    });
    doc.save().moveTo(M, y + h).lineTo(M + W, y + h).lineWidth(0.4).strokeColor(LINEA).stroke().restore();
    y += h;
  });

  y += 12;
  const t = c.calc.totales;
  const filas = [
    ['SUBTOTAL 15%', t.subtotal15],
    ...(t.subtotal8 ? [['SUBTOTAL 8%', t.subtotal8]] : []),
    ...(t.subtotal5 ? [['SUBTOTAL 5%', t.subtotal5]] : []),
    ['SUBTOTAL 0%', t.subtotal0],
    ['SUBTOTAL NO OBJETO DE IVA', t.noObjeto],
    ['SUBTOTAL EXENTO DE IVA', t.exento],
    ['SUBTOTAL SIN IMPUESTOS', t.subtotal],
    ['TOTAL DESCUENTO', t.descuento],
    ['ICE', 0],
    ['IVA 15%', t.iva15],
    ...(t.iva8 ? [['IVA 8%', t.iva8]] : []),
    ...(t.iva5 ? [['IVA 5%', t.iva5]] : []),
    ...(c.tipo === '01' ? [['PROPINA', 0]] : []),
    [c.tipo === '04' ? 'VALOR TOTAL MODIFICADO' : 'VALOR TOTAL', t.total]
  ];
  const altoTot = filas.length * 16 + 4;
  const adicionales = (c.infoAdicional || []).filter(x => x.valor);
  const pagos = c.tipo === '01' ? (c.pagos || []) : [];
  let altoInfo = 30 + adicionales.length * 13 + (pagos.length ? 34 + pagos.length * 16 : 0);
  if (y + Math.max(altoTot, altoInfo) > doc.page.height - 50) {
    doc.addPage();
    y = M;
  }

  const wt = 220;
  const xt = M + W - wt;
  let yt = y;
  filas.forEach((f, i) => {
    const ultimo = i === filas.length - 1;
    if (ultimo) {
      doc.save().roundedRect(xt, yt, wt, 20, 4).fill(RELLENO).restore();
      doc.font('Helvetica-Bold').fontSize(9).fillColor(SOBRE).text(f[0], xt + 8, yt + 6, { width: 140 });
      doc.text('$ ' + f2(f[1]), xt + 140, yt + 6, { width: wt - 148, align: 'right' });
      yt += 20;
    } else {
      doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GRIS).text(f[0], xt + 8, yt + 4.5, { width: 140 });
      doc.font('Helvetica').fontSize(8).fillColor(TINTA).text(f2(f[1]), xt + 140, yt + 4.5, { width: wt - 148, align: 'right' });
      doc.save().moveTo(xt, yt + 16).lineTo(xt + wt, yt + 16).lineWidth(0.4).strokeColor(LINEA).stroke().restore();
      yt += 16;
    }
  });

  const wi = W - wt - 14;
  let yi = y;
  doc.font('Helvetica-Bold').fontSize(8.5).fillColor(COLOR).text('Información Adicional', M + 10, yi + 9, { width: wi - 20 });
  yi = doc.y + 4;
  for (const a of adicionales) {
    yi = etiquetaValor(doc, M + 10, yi, wi - 20, a.nombre + ':', a.valor) + 2;
  }
  yi += 6;
  caja(doc, M, y, wi, yi - y);

  if (pagos.length) {
    yi += 10;
    const yp = yi;
    doc.save().roundedRect(M, yi, wi, 18, 4).fill(FONDO).restore();
    doc.font('Helvetica-Bold').fontSize(7.5).fillColor(GRIS).text('Forma de pago', M + 8, yi + 5.5, { width: wi - 120 });
    doc.text('Valor', M + wi - 110, yi + 5.5, { width: 100, align: 'right' });
    yi += 18;
    for (const p of pagos) {
      const fp = FORMAS_PAGO.find(x => x.codigo === p.formaPago);
      const nombre = `${p.formaPago} - ${fp ? fp.nombre.toUpperCase() : ''}${p.plazo ? ` (${p.plazo} ${p.unidadTiempo || 'dias'})` : ''}`;
      doc.font('Helvetica').fontSize(7.5).fillColor(TINTA).text(nombre, M + 8, yi + 4, { width: wi - 125 });
      const hh = Math.max(16, doc.y - yi + 4);
      doc.text(f2(p.total), M + wi - 110, yi + 4, { width: 100, align: 'right' });
      yi += hh;
    }
    caja(doc, M, yp, wi, yi - yp);
  }

  const rango = doc.bufferedPageRange();
  for (let i = 0; i < rango.count; i++) {
    doc.switchToPage(i);
    doc.page.margins.bottom = 0;
    if (!autorizado) {
      doc.save().rotate(-32, { origin: [doc.page.width / 2, doc.page.height / 2] })
        .font('Helvetica-Bold').fontSize(42).fillColor('#E5484D').fillOpacity(0.12)
        .text('SIN VALOR TRIBUTARIO', 0, doc.page.height / 2 - 40, { width: doc.page.width, align: 'center' })
        .fontSize(18).text(c.estado === 'BORRADOR' ? 'VISTA PREVIA' : `ESTADO: ${c.estado}`, 0, doc.page.height / 2 + 10, { width: doc.page.width, align: 'center' })
        .restore();
    }
    const yf = doc.page.height - 30;
    doc.save().moveTo(M, yf - 6).lineTo(M + W, yf - 6).lineWidth(0.6).strokeColor(ACENTO).stroke().restore();
    doc.font('Helvetica').fontSize(7).fillColor(GRIS_CLARO)
      .text(`${e.nombreComercial || e.razonSocial || ''}${e.web ? ' · ' + e.web : ''}${e.email ? ' · ' + e.email : ''}${e.telefono ? ' · ' + e.telefono : ''}`, M, yf, { width: W - 80, lineBreak: false });
    doc.text(`Página ${i + 1} de ${rango.count}`, M + W - 80, yf, { width: 80, align: 'right', lineBreak: false });
  }

  doc.end();
  return fin;
}

module.exports = { generarRIDE };
