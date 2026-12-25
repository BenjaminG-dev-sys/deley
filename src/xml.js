const crypto = require('crypto');
const { esc, f2, f6, pad, fechaSRI, fechaClave, limpiar } = require('./util');

function modulo11(cadena) {
  let factor = 2;
  let suma = 0;
  for (let i = cadena.length - 1; i >= 0; i--) {
    suma += Number(cadena[i]) * factor;
    factor = factor === 7 ? 2 : factor + 1;
  }
  const dv = 11 - (suma % 11);
  if (dv === 11) return 0;
  if (dv === 10) return 1;
  return dv;
}

function generarClaveAcceso({ fecha, codDoc, ruc, ambiente, estab, ptoEmi, secuencial, codigoNumerico, tipoEmision = '1' }) {
  const num = codigoNumerico || pad(crypto.randomInt(0, 99999999), 8);
  const base = `${fechaClave(fecha)}${codDoc}${ruc}${ambiente}${estab}${ptoEmi}${pad(secuencial, 9)}${num}${tipoEmision}`;
  if (base.length !== 48 || !/^\d+$/.test(base)) throw new Error('No se pudo generar la clave de acceso: revisa RUC, establecimiento y punto de emisión.');
  return base + modulo11(base);
}

function tag(nombre, valor, max) {
  if (valor === undefined || valor === null || limpiar(valor) === '') return '';
  return `<${nombre}>${esc(valor, max)}</${nombre}>`;
}

function infoTributaria(c, codDoc) {
  const e = c.emisor;
  return '<infoTributaria>' +
    tag('ambiente', c.ambiente) +
    tag('tipoEmision', '1') +
    tag('razonSocial', e.razonSocial, 300) +
    tag('nombreComercial', e.nombreComercial, 300) +
    tag('ruc', e.ruc) +
    tag('claveAcceso', c.claveAcceso) +
    tag('codDoc', codDoc) +
    tag('estab', c.estab) +
    tag('ptoEmi', c.ptoEmi) +
    tag('secuencial', pad(c.secuencial, 9)) +
    tag('dirMatriz', e.dirMatriz, 300) +
    tag('agenteRetencion', e.agenteRetencion) +
    tag('contribuyenteRimpe', e.rimpe) +
    '</infoTributaria>';
}

function totalConImpuestos(impuestos) {
  return '<totalConImpuestos>' + impuestos.map(g =>
    '<totalImpuesto>' +
    tag('codigo', g.codigo) +
    tag('codigoPorcentaje', g.codigoPorcentaje) +
    tag('baseImponible', f2(g.base)) +
    tag('valor', f2(g.valor)) +
    '</totalImpuesto>').join('') + '</totalConImpuestos>';
}

function impuestoDetalle(it) {
  return '<impuestos><impuesto>' +
    tag('codigo', '2') +
    tag('codigoPorcentaje', it.iva) +
    tag('tarifa', String(it.tarifa)) +
    tag('baseImponible', f2(it.base)) +
    tag('valor', f2(it.ivaValor)) +
    '</impuesto></impuestos>';
}

function detallesAdicionales(it) {
  if (!it.detalle) return '';
  return `<detallesAdicionales><detAdicional nombre="Detalle" valor="${esc(it.detalle, 300)}"/></detallesAdicionales>`;
}

function infoAdicional(campos) {
  const lista = (campos || []).filter(x => limpiar(x.nombre) && limpiar(x.valor)).slice(0, 15);
  if (!lista.length) return '';
  return '<infoAdicional>' + lista.map(x => `<campoAdicional nombre="${esc(x.nombre, 300)}">${esc(x.valor, 300)}</campoAdicional>`).join('') + '</infoAdicional>';
}

function fechaEmisionSRI(c) {
  return fechaSRI(new Date(c.fechaEmision));
}

function facturaXml(c) {
  const e = c.emisor;
  const t = c.calc.totales;
  const detalles = c.calc.items.map(it =>
    '<detalle>' +
    tag('codigoPrincipal', it.codigo, 25) +
    tag('codigoAuxiliar', it.codigoAux, 25) +
    tag('descripcion', it.descripcion, 300) +
    tag('cantidad', f6(it.cantidad)) +
    tag('precioUnitario', f6(it.precio)) +
    tag('descuento', f2(it.descuento)) +
    tag('precioTotalSinImpuesto', f2(it.base)) +
    detallesAdicionales(it) +
    impuestoDetalle(it) +
    '</detalle>').join('');

  const pagos = '<pagos>' + c.pagos.map(p =>
    '<pago>' +
    tag('formaPago', p.formaPago) +
    tag('total', f2(p.total)) +
    (p.plazo ? tag('plazo', String(p.plazo)) + tag('unidadTiempo', p.unidadTiempo || 'dias') : '') +
    '</pago>').join('') + '</pagos>';

  return '<?xml version="1.0" encoding="UTF-8"?>' +
    '<factura id="comprobante" version="1.1.0">' +
    infoTributaria(c, '01') +
    '<infoFactura>' +
    tag('fechaEmision', fechaEmisionSRI(c)) +
    tag('dirEstablecimiento', e.dirEstablecimiento || e.dirMatriz, 300) +
    tag('contribuyenteEspecial', e.contribuyenteEspecial) +
    tag('obligadoContabilidad', e.obligadoContabilidad) +
    tag('tipoIdentificacionComprador', c.cliente.tipoId) +
    tag('razonSocialComprador', c.cliente.razonSocial, 300) +
    tag('identificacionComprador', c.cliente.identificacion, 20) +
    tag('direccionComprador', c.cliente.direccion, 300) +
    tag('totalSinImpuestos', f2(t.subtotal)) +
    tag('totalDescuento', f2(t.descuento)) +
    totalConImpuestos(c.calc.impuestos) +
    tag('propina', '0.00') +
    tag('importeTotal', f2(t.total)) +
    tag('moneda', 'DOLAR') +
    pagos +
    '</infoFactura>' +
    '<detalles>' + detalles + '</detalles>' +
    infoAdicional(c.infoAdicional) +
    '</factura>';
}

function notaCreditoXml(c) {
  const e = c.emisor;
  const t = c.calc.totales;
  const detalles = c.calc.items.map(it =>
    '<detalle>' +
    tag('codigoInterno', it.codigo, 25) +
    tag('codigoAdicional', it.codigoAux, 25) +
    tag('descripcion', it.descripcion, 300) +
    tag('cantidad', f6(it.cantidad)) +
    tag('precioUnitario', f6(it.precio)) +
    tag('descuento', f2(it.descuento)) +
    tag('precioTotalSinImpuesto', f2(it.base)) +
    detallesAdicionales(it) +
    impuestoDetalle(it) +
    '</detalle>').join('');

  return '<?xml version="1.0" encoding="UTF-8"?>' +
    '<notaCredito id="comprobante" version="1.1.0">' +
    infoTributaria(c, '04') +
    '<infoNotaCredito>' +
    tag('fechaEmision', fechaEmisionSRI(c)) +
    tag('dirEstablecimiento', e.dirEstablecimiento || e.dirMatriz, 300) +
    tag('tipoIdentificacionComprador', c.cliente.tipoId) +
    tag('razonSocialComprador', c.cliente.razonSocial, 300) +
    tag('identificacionComprador', c.cliente.identificacion, 20) +
    tag('contribuyenteEspecial', e.contribuyenteEspecial) +
    tag('obligadoContabilidad', e.obligadoContabilidad) +
    tag('codDocModificado', '01') +
    tag('numDocModificado', c.docModificado.numero) +
    tag('fechaEmisionDocSustento', c.docModificado.fecha) +
    tag('totalSinImpuestos', f2(t.subtotal)) +
    tag('valorModificacion', f2(t.total)) +
    tag('moneda', 'DOLAR') +
    totalConImpuestos(c.calc.impuestos) +
    tag('motivo', c.motivo, 300) +
    '</infoNotaCredito>' +
    '<detalles>' + detalles + '</detalles>' +
    infoAdicional(c.infoAdicional) +
    '</notaCredito>';
}

function construirXml(c) {
  return c.tipo === '04' ? notaCreditoXml(c) : facturaXml(c);
}

module.exports = { generarClaveAcceso, modulo11, construirXml, facturaXml, notaCreditoXml };
