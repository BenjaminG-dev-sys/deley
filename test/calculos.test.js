const test = require('node:test');
const assert = require('node:assert/strict');
const { calcular } = require('../src/calculos');
const { modulo11, generarClaveAcceso } = require('../src/xml');
const { validarIdentificacion } = require('../src/util');
const { derivarPaleta, contraste, PROYECTO } = require('../src/marca');

test('el IVA se calcula por tarifa y el total cuadra', () => {
  const { totales: t } = calcular([
    { descripcion: 'A', cantidad: 3, precio: 0.35, iva: '4' },
    { descripcion: 'B', cantidad: 2, precio: 10, descuento: 1, iva: '4' },
    { descripcion: 'C', cantidad: 1, precio: 5, iva: '0' }
  ]);
  assert.equal(t.subtotal15, 20.05);
  assert.equal(t.subtotal0, 5);
  assert.equal(t.descuento, 1);
  assert.equal(t.iva, 3.01);
  assert.equal(t.total, 28.06);
});

test('la clave de acceso tiene 49 dígitos y su verificador es correcto', () => {
  const clave = generarClaveAcceso({ fecha: new Date('2026-01-15T12:00:00-05:00'), codDoc: '01', ruc: '1790000000001', ambiente: '1', estab: '001', ptoEmi: '002', secuencial: 7, codigoNumerico: '12345678' });
  assert.equal(clave.slice(0, 48), '150120260117900000000011001002000000007123456781');
  assert.equal(Number(clave[48]), modulo11(clave.slice(0, 48)));
  // Calculado a mano: 4*2 + 3*3 + 2*4 + 1*5 = 30; 11 - (30 % 11) = 3.
  assert.equal(modulo11('1234'), 3);
});

test('la fecha de la clave usa la hora de Ecuador, no la del servidor', () => {
  const clave = generarClaveAcceso({ fecha: new Date('2026-01-16T03:00:00Z'), codDoc: '01', ruc: '1790000000001', ambiente: '1', estab: '001', ptoEmi: '001', secuencial: 1 });
  assert.equal(clave.slice(0, 8), '15012026');
});

test('valida cédula, RUC y consumidor final', () => {
  assert.equal(validarIdentificacion('05', '1710034065'), null);
  assert.ok(validarIdentificacion('05', '1710034066'));
  assert.ok(validarIdentificacion('04', '1710034065'));
  assert.equal(validarIdentificacion('07', '9999999999999'), null);
});

test('la marca del negocio respeta su color y siempre se puede leer', () => {
  for (const primario of ['#FFD700', '#FF69B4', '#000000', '#FFFFFF', '#1E90FF']) {
    const { documento: d, ui } = derivarPaleta({ primario });
    assert.ok(contraste(d.relleno, d.sobreRelleno) >= 4.5, `relleno ${primario}`);
    assert.ok(contraste(d.texto, '#FFFFFF') >= 4.5, `texto ${primario}`);
    assert.ok(contraste(ui['--brand'], ui['--on-brand']) >= 4.5, `botón ${primario}`);
    assert.ok(contraste(ui['--primary'], '#E2E9E6') >= 4.5, `enlace ${primario}`);
  }
  assert.equal(derivarPaleta({ primario: '#ffd700' }).documento.relleno, '#FFD700');
});

test('sin marca configurada, la factura no usa los colores de DeLey', () => {
  const usados = Object.values(derivarPaleta().documento);
  for (const c of Object.values(PROYECTO.colores)) assert.ok(!usados.includes(c));
});

test('el correo al cliente solo habla de validez tributaria en producción', () => {
  const { plantilla } = require('../src/correo');
  const base = {
    tipo: '01', numero: '001-001-000000001', claveAcceso: '1'.repeat(49), fechaEmision: '2026-01-15T12:00:00Z',
    emisor: { razonSocial: 'MI TIENDA', ruc: '1790000000001' },
    cliente: { razonSocial: 'ANA', identificacion: '1710034065' },
    calc: { totales: { total: 11.5 } }
  };
  const estilo = { texto: '#334155', relleno: '#334155', acento: '#94A3B8' };
  const prueba = plantilla({ ...base, ambiente: '1' }, '', estilo);
  const real = plantilla({ ...base, ambiente: '2' }, '', estilo);
  assert.match(prueba.asunto, /^\[PRUEBA\]/);
  for (const texto of [prueba.html, prueba.text]) {
    assert.match(texto, /sin validez tributaria/);
    assert.doesNotMatch(texto, /autorizada por el|con validez tributaria/);
  }
  assert.doesNotMatch(real.asunto, /PRUEBA/);
  assert.match(real.html, /comprobante con validez tributaria/);
  assert.doesNotMatch(real.html, /sin validez/);
});
