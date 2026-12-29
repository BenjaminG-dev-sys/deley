const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const net = require('node:net');
const os = require('node:os');
const path = require('node:path');

const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'deley-test-'));
process.env.DATA_DIR = datos;
delete process.env.TRUST_PROXY;
const { iniciarSriFalso, firmaDePrueba } = require('../scripts/sri-falso');
const app = require('../server');

let sri, servidor, url, token, perfil, llave;

async function pedir(metodo, ruta, { cuerpo, auth = token, cabeceras } = {}) {
  const r = await fetch(url + ruta, {
    method: metodo,
    headers: { 'Content-Type': 'application/json', ...(auth ? { Authorization: `Bearer ${auth}` } : {}), ...cabeceras },
    body: cuerpo && JSON.stringify(cuerpo)
  });
  const tipo = r.headers.get('content-type') || '';
  return { status: r.status, tipo, headers: r.headers, datos: tipo.includes('json') ? await r.json() : Buffer.from(await r.arrayBuffer()) };
}
const v1 = (metodo, ruta, cuerpo, auth = llave) => pedir(metodo, `/api/v1${ruta}`, { cuerpo, auth });

const PEDIDO = {
  referencia: 'pedido-1',
  cliente: { tipoId: '05', identificacion: '1710034065', razonSocial: 'Ana & Luis <Prueba>', email: 'ana@ejemplo.com' },
  items: [{ codigo: 'A1', descripcion: 'Producto', cantidad: 2, precio: 10, iva: '4' }],
  formaPago: '20'
};

test.before(async () => {
  sri = await iniciarSriFalso();
  servidor = await new Promise(r => { const s = app.listen(0, '127.0.0.1', () => r(s)); });
  url = `http://127.0.0.1:${servidor.address().port}`;
});

test.after(() => {
  sri.cerrar();
  servidor.closeAllConnections();
  servidor.close();
  fs.rmSync(datos, { recursive: true, force: true });
});

test('el registro crea el administrador con la marca de su negocio, una sola vez', async () => {
  const r = await pedir('POST', '/api/registro', { cuerpo: { usuario: 'admin', clave: 'clave-segura', negocio: 'Mi Tienda', primario: '#FFD700' } });
  assert.equal(r.status, 200);
  token = r.datos.token;
  perfil = (await pedir('GET', '/api/sesion')).datos.perfiles[0];
  assert.equal(perfil.nombre, 'Mi Tienda');
  assert.equal(perfil.paleta['--brand'], '#FFD700');
  assert.equal((await pedir('POST', '/api/registro', { cuerpo: { usuario: 'otro', clave: 'clave-segura' } })).status, 400);
});

test('un dato incorrecto dice a qué campo pertenece', async () => {
  const cliente = c => pedir('POST', '/api/clientes', { cuerpo: { tipoId: '05', identificacion: '1710034065', razonSocial: 'Ana', ...c } });
  assert.deepEqual((await cliente({ identificacion: '' })).datos, { error: 'Ingresa la identificación.', campo: 'identificacion' });
  assert.equal((await cliente({ razonSocial: ' ' })).datos.campo, 'razonSocial');
  assert.equal((await pedir('POST', '/api/usuarios', { cuerpo: { usuario: 'caja', clave: '123', rol: 'admin' } })).datos.campo, 'clave');
});

test('no factura sin emisor ni firma, y no gasta numeración', async () => {
  llave = (await pedir('POST', `/api/perfiles/${perfil.id}/llaves`, { cuerpo: { nombre: 'Tienda' } })).datos.llave;
  assert.match(llave, /^fct_/);
  assert.equal((await v1('POST', '/facturas', PEDIDO)).status, 400);
  await pedir('PUT', `/api/perfiles/${perfil.id}`, { cuerpo: { emisor: { ruc: '1790000000001', razonSocial: 'Mi Tienda S.A.', dirMatriz: 'Quito' } } });
  const mala = await pedir('POST', `/api/perfiles/${perfil.id}/firma`, { cuerpo: { archivoBase64: firmaDePrueba('abc').toString('base64'), password: 'otra' } });
  assert.equal(mala.status, 400);
  const buena = await pedir('POST', `/api/perfiles/${perfil.id}/firma`, { cuerpo: { archivoBase64: firmaDePrueba('abc').toString('base64'), password: 'abc' } });
  assert.equal(buena.datos.listo, true);
  assert.ok(!JSON.stringify(buena.datos).includes('"password"'));
  assert.equal(buena.datos.secuenciales['01'], 0);
});

test('la API emite, firma y autoriza una factura; repetir la referencia no la duplica', async () => {
  const [a, b] = await Promise.all([v1('POST', '/facturas', PEDIDO), v1('POST', '/facturas', PEDIDO)]);
  assert.deepEqual([a.status, b.status].sort(), [200, 201]);
  assert.equal(a.datos.id, b.datos.id);
  const c = await v1('POST', '/facturas', PEDIDO);
  assert.equal(c.status, 200);
  assert.equal(c.datos.estado, 'AUTORIZADO');
  assert.equal(c.datos.numero, '001-001-000000001');
  assert.equal(c.datos.total, 23);
  assert.equal(sri.estado.envios, 1);

  const enviado = sri.estado.recibidos.get(c.datos.claveAcceso);
  assert.match(enviado, /<ds:Signature/);
  assert.match(enviado, /ANA &amp; LUIS &lt;PRUEBA&gt;/);

  const pdf = await v1('GET', `/comprobantes/${c.datos.id}/pdf`);
  assert.equal(pdf.datos.subarray(0, 5).toString(), '%PDF-');
  assert.match((await v1('GET', `/comprobantes/${c.datos.id}/xml`)).datos.toString(), /<estado>AUTORIZADO<\/estado>/);
  assert.equal((await v1('GET', '/comprobantes?referencia=pedido-1')).datos.length, 1);
});

test('la API rechaza datos dudosos sin gastar numeración', async () => {
  const con = item => v1('POST', '/facturas', { ...PEDIDO, referencia: 'x', items: [{ ...PEDIDO.items[0], ...item }] });
  for (const item of [{ iva: 15 }, { iva: '12' }, { precio: -5 }, { precio: 'gratis' }, { cantidad: 0 }, { descuento: 99 }, { descripcion: '' }]) {
    assert.equal((await con(item)).status, 400, JSON.stringify(item));
  }
  assert.equal((await v1('POST', '/facturas', { ...PEDIDO, referencia: 'x', formaPago: '99' })).status, 400);
  assert.equal((await v1('POST', '/facturas', { ...PEDIDO, referencia: 'x', cliente: { tipoId: '07' }, items: [{ descripcion: 'Caro', cantidad: 1, precio: 60 }] })).status, 400);
  assert.equal((await pedir('GET', `/api/perfiles/${perfil.id}`)).datos.secuenciales['01'], 1);
});

test('la nota de crédito acredita la factura completa y no permite pasarse', async () => {
  const [fac] = (await v1('GET', '/comprobantes?referencia=pedido-1')).datos;
  const nc = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Devolución', referencia: 'dev-1' });
  assert.equal(nc.status, 201);
  assert.equal(nc.datos.estado, 'AUTORIZADO');
  assert.equal(nc.datos.total, 23);
  assert.equal(nc.datos.facturaId, fac.id);
  assert.equal((await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Otra' })).status, 400);
});

test('una nota de crédito no acredita otra vez lo que ya se acreditó', async () => {
  const pedido = { ...PEDIDO, referencia: 'pedido-nc-parcial', items: [
    { codigo: 'A1', descripcion: 'Producto A', cantidad: 1, precio: 10, iva: '4' },
    { codigo: 'B1', descripcion: 'Producto B', cantidad: 1, precio: 10, iva: '4' }
  ] };
  const fac = (await v1('POST', '/facturas', pedido)).datos;
  const nc1 = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Devolución de A', items: [{ indice: 0, cantidad: 1 }] });
  assert.equal(nc1.status, 201);
  const otraVez = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Devolución de A otra vez', items: [{ indice: 0, cantidad: 1 }] });
  assert.equal(otraVez.status, 400);
  assert.match(otraVez.datos.error, /ya se acreditó/);
  const repetida = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Línea repetida', items: [{ indice: 1, cantidad: 1 }, { indice: 1, cantidad: 1 }] });
  assert.equal(repetida.status, 400);
  assert.match(repetida.datos.error, /solo quedan 1/);
  const nula = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Ítem vacío', items: [null] });
  assert.equal(nula.status, 400);
  for (const indice of [null, '', true, 5, 'length', 'map', -1, 1.5, '1e0']) {
    const mal = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Índice inválido', items: [{ indice, cantidad: 1 }] });
    assert.equal(mal.status, 400, JSON.stringify(indice));
    assert.doesNotMatch(mal.datos.error, /undefined|Cannot read/, JSON.stringify(indice));
  }
  const nc2 = await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'Devolución de B', items: [{ indice: 1, cantidad: 1 }] });
  assert.equal(nc2.status, 201);
  assert.equal(nc2.datos.total, 11.5);
});

test('si el SRI devuelve la factura se informa el motivo', async () => {
  sri.estado.devolver = { identificador: '35', mensaje: 'ARCHIVO NO CUMPLE ESTRUCTURA XML' };
  const r = await v1('POST', '/facturas', { ...PEDIDO, referencia: 'pedido-2' });
  sri.estado.devolver = null;
  assert.equal(r.datos.estado, 'DEVUELTA');
  assert.equal(r.datos.mensajes[0].identificador, '35');
});

test('una llave solo sirve para la API y para su propio perfil', async () => {
  assert.equal((await v1('GET', '/estado', null, 'fct_inventada')).status, 401);
  assert.equal((await v1('GET', '/estado', null, token)).status, 401);
  assert.equal((await pedir('GET', '/api/sesion', { auth: llave })).status, 401);
  const otro = (await pedir('POST', '/api/perfiles', { cuerpo: { nombre: 'Otro negocio' } })).datos;
  const l2 = (await pedir('POST', `/api/perfiles/${otro.id}/llaves`, { cuerpo: { nombre: 'B' } })).datos;
  const [fac] = (await v1('GET', '/comprobantes?referencia=pedido-1')).datos;
  assert.equal((await v1('GET', `/comprobantes/${fac.id}`, null, l2.llave)).status, 404);
  assert.equal((await v1('POST', '/notas-credito', { facturaId: fac.id, motivo: 'x' }, l2.llave)).status, 404);
  await pedir('DELETE', `/api/perfiles/${otro.id}/llaves/${l2.id}`);
  assert.equal((await v1('GET', '/estado', null, l2.llave)).status, 401);
  assert.ok(!fs.readFileSync(path.join(datos, 'db.json'), 'utf8').includes(llave), 'la llave no se guarda en claro');
});

test('un facturador no ve otros negocios ni la configuración', async () => {
  const otro = (await pedir('GET', '/api/perfiles')).datos.find(p => p.nombre === 'Otro negocio');
  await pedir('POST', '/api/usuarios', { cuerpo: { usuario: 'caja', clave: 'clave-segura', rol: 'facturador', perfilId: otro.id } });
  const caja = (await pedir('POST', '/api/login', { cuerpo: { usuario: 'caja', clave: 'clave-segura' } })).datos.token;
  const comoCaja = (metodo, ruta) => pedir(metodo, ruta, { auth: caja, cabeceras: { 'X-Perfil': perfil.id } });
  assert.equal((await comoCaja('GET', '/api/comprobantes?todos=1')).datos.length, 0);
  assert.equal((await comoCaja('GET', '/api/config')).status, 403);
  assert.equal((await comoCaja('GET', `/api/perfiles/${perfil.id}/llaves`)).status, 403);
  assert.equal((await comoCaja('GET', `/api/perfiles/${perfil.id}/vista-previa`)).status, 400);
});

test('el token en la URL solo sirve para leer', async () => {
  assert.equal((await pedir('GET', `/api/sesion?t=${token}`, { auth: '' })).status, 200);
  assert.equal((await pedir('POST', `/api/productos?t=${token}`, { auth: '', cuerpo: { codigo: 'X', descripcion: 'X' } })).status, 401);
});

test('el límite de intentos de login no se salta falsificando cabeceras', async () => {
  const intentar = i => pedir('POST', '/api/login', { auth: '', cuerpo: { usuario: 'admin', clave: 'mala' }, cabeceras: { 'X-Forwarded-For': `10.0.0.${i}`, 'CF-Connecting-IP': `10.0.0.${i}` } });
  let ultimo;
  for (let i = 0; i < 9; i++) ultimo = await intentar(i);
  assert.match(ultimo.datos.error, /Demasiados intentos/);
});

test('la página principal lleva las cabeceras de seguridad', async () => {
  const r = await pedir('GET', '/', { auth: '' });
  assert.match(r.headers.get('content-security-policy'), /default-src 'self'/);
  assert.equal(r.headers.get('x-content-type-options'), 'nosniff');
  assert.equal((await pedir('GET', '/api/no-existe')).status, 404);
});

test('el panel separa lo que exige una acción y el remitente muestra el buzón real', async () => {
  const antes = (await pedir('GET', '/api/panel')).datos.porResolver;
  assert.equal(antes.total, antes.lista.length);
  for (const c of antes.lista) assert.ok(c.estado !== 'AUTORIZADO' || c.correo?.enviado === false, c.numero);
  assert.equal((await pedir('GET', `/api/perfiles/${perfil.id}`)).datos.buzonSalida, '');
  await pedir('PUT', '/api/config', { cuerpo: { smtp: { user: 'usuario@ejemplo.com', fromEmail: 'caja@ejemplo.com' } } });
  assert.equal((await pedir('GET', `/api/perfiles/${perfil.id}`)).datos.buzonSalida, 'caja@ejemplo.com');
});

test('una venta sin correo del cliente no cuenta como correo fallido', async () => {
  await pedir('PUT', '/api/config', { cuerpo: { smtp: { host: '127.0.0.1', port: 1, user: 'caja@ejemplo.com', pass: 'x', envioAutomatico: true } } });
  const antes = (await pedir('GET', '/api/panel')).datos.porResolver.total;
  const emitir = async (referencia, email) => {
    const id = (await v1('POST', '/facturas', { ...PEDIDO, referencia, cliente: { ...PEDIDO.cliente, email } })).datos.id;
    for (let i = 0; i < 60; i++) {
      const c = (await pedir('GET', `/api/comprobantes/${id}`)).datos;
      if (c.estado === 'AUTORIZADO' && (!email || c.correo?.error)) return c;
      await new Promise(r => setTimeout(r, 100));
    }
    throw new Error('El comprobante no llegó al estado esperado.');
  };
  assert.ok(!(await emitir('sin-correo', '')).correo?.error);
  assert.equal((await pedir('GET', '/api/panel')).datos.porResolver.total, antes);
  assert.match((await emitir('con-correo', 'ana@ejemplo.com')).correo.error, /No se pudo conectar con el servidor de correo/);
  assert.equal((await pedir('GET', '/api/panel')).datos.porResolver.total, antes + 1);
});

test('la guía de la API se abre desde la app', async () => {
  const r = await pedir('GET', '/ayuda/api', { auth: '' });
  assert.equal(r.status, 200);
  assert.match(r.tipo, /text\/plain; charset=utf-8/i);
  assert.match(r.datos.toString(), /POST \/facturas/);
});

test('la prueba de correo de la guía no guarda datos que no funcionan', async () => {
  const antes = (await pedir('GET', '/api/config')).datos;
  const r = await pedir('POST', '/api/config/smtp/probar', { cuerpo: { para: 'ana@ejemplo.com', smtp: { host: '127.0.0.1', port: 2, user: 'otro@ejemplo.com', pass: 'y' } } });
  assert.equal(r.status, 400);
  assert.deepEqual((await pedir('GET', '/api/config')).datos, antes);
});

test('el correo sale con el nombre del negocio y exige una dirección de remitente válida', async () => {
  let recibido = '';
  const buzon = net.createServer(s => {
    let datos = false;
    s.write('220 listo\r\n');
    s.on('data', d => {
      recibido += d;
      if (datos) { if (recibido.endsWith('\r\n.\r\n')) { datos = false; s.write('250 ok\r\n'); } return; }
      const orden = String(d).slice(0, 4).toUpperCase();
      datos = orden === 'DATA';
      s.write({ EHLO: '250-listo\r\n250 AUTH PLAIN\r\n', AUTH: '235 ok\r\n', DATA: '354 sigue\r\n', QUIT: '221 adiós\r\n' }[orden] || '250 ok\r\n');
    });
    s.on('error', () => {});
  });
  await new Promise(r => buzon.listen(0, '127.0.0.1', r));
  const probar = smtp => pedir('POST', '/api/config/smtp/probar', { cuerpo: { para: 'ana@ejemplo.com', smtp: { host: '127.0.0.1', port: buzon.address().port, secure: false, pass: 'x', fromName: 'Tienda\\', ...smtp } } });
  try {
    assert.equal((await probar({ user: 'usuario', fromEmail: 'caja@ejemplo.com' })).status, 200);
    assert.match(recibido, /MAIL FROM:<caja@ejemplo\.com>/);
    assert.match(recibido, /RCPT TO:<ana@ejemplo\.com>/);
    assert.ok(recibido.includes('From: "Tienda\\\\" <caja@ejemplo.com>'));
    const sinRemitente = await probar({ user: 'usuario', fromEmail: '' });
    assert.equal(sinRemitente.status, 400);
    assert.match(sinRemitente.datos.error, /Correo remitente/);
  } finally {
    buzon.close();
  }
});

test('al pasar a producción, lo emitido en pruebas no cuenta como venta ni admite notas de crédito', async () => {
  const prueba = () => pedir('POST', `/api/perfiles/${perfil.id}/factura-prueba`);
  const f = (await prueba()).datos;
  assert.equal(f.estado, 'AUTORIZADO');
  assert.equal(f.ambiente, '1');
  const antes = (await pedir('GET', '/api/panel')).datos;
  assert.ok(antes.ventasMes > 0 && antes.checklist.prueba);
  assert.equal((await pedir('GET', `/api/perfiles/${perfil.id}`)).datos.serieEnProduccion, false);

  await pedir('PUT', `/api/perfiles/${perfil.id}`, { cuerpo: { emisor: { ambiente: '2' }, secuenciales: { '01': 0, '04': 0 } } });
  const despues = (await pedir('GET', '/api/panel')).datos;
  assert.equal(despues.ventasMes, 0);
  assert.equal(despues.porResolver.total, 0);
  const emitidos = (await pedir('GET', '/api/comprobantes')).datos.length;
  const real = await prueba();
  assert.equal(real.status, 400);
  assert.match(real.datos.error, /ya está en producción/);
  const nota = await pedir('POST', '/api/notas-credito', { cuerpo: { facturaId: f.id, items: [{ indice: 0, cantidad: 1 }], motivo: 'Prueba' } });
  assert.match(nota.datos.error, /otro ambiente/);
  assert.equal((await pedir('GET', '/api/comprobantes')).datos.length, emitidos);
});
