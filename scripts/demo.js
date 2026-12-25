// npm run demo: abre DeLey con un negocio ficticio y un SRI simulado. Nada sale a internet
// y los datos van a una carpeta temporal que se borra al cerrar.
const fs = require('fs');
const os = require('os');
const path = require('path');

const PORT = Number(process.env.PORT) || 3000;
const datos = fs.mkdtempSync(path.join(os.tmpdir(), 'deley-demo-'));
process.env.DATA_DIR = datos;

const { iniciarSriFalso, firmaDePrueba } = require('./sri-falso');
const app = require('../server');

const USUARIO = 'demo';
const CLAVE = 'demo-deley';

(async () => {
  await iniciarSriFalso();
  await new Promise(r => app.listen(PORT, '127.0.0.1', r));
  const base = `http://127.0.0.1:${PORT}/api`;
  let token = '';
  const pedir = async (metodo, ruta, cuerpo) => {
    const r = await fetch(base + ruta, { method: metodo, headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` }, body: cuerpo && JSON.stringify(cuerpo) });
    const j = await r.json();
    if (!r.ok) throw new Error(`${ruta}: ${j.error}`);
    return j;
  };
  token = (await pedir('POST', '/registro', { usuario: USUARIO, clave: CLAVE, negocio: 'Panadería La Esquina', primario: '#B5472A' })).token;
  const { perfiles: [p] } = await pedir('GET', '/sesion');
  await pedir('PUT', `/perfiles/${p.id}`, {
    colores: { primario: '#B5472A', acento: '#E8B04A' },
    emisor: { ruc: '1790000000001', razonSocial: 'PANADERÍA LA ESQUINA DEMO', nombreComercial: 'Panadería La Esquina', dirMatriz: 'Calle de Ejemplo 123, Quito', email: 'hola@ejemplo.com' }
  });
  await pedir('POST', `/perfiles/${p.id}/firma`, { archivoBase64: firmaDePrueba('demo').toString('base64'), password: 'demo' });
  for (const [codigo, descripcion, precio, iva] of [['PAN-01', 'Pan de yuca (docena)', 3.6, '0'], ['TOR-02', 'Torta de chocolate', 18, '4'], ['CAF-01', 'Café pasado', 1.5, '4']]) {
    await pedir('POST', '/productos', { codigo, descripcion, precio, iva, tipo: 'bien' });
  }
  await pedir('POST', '/facturas', {
    cliente: { tipoId: '04', identificacion: '1790000001001', razonSocial: 'Cafetería de Ejemplo', email: 'cliente@ejemplo.com', direccion: 'Av. Ficticia 456, Quito' },
    items: [{ codigo: 'TOR-02', descripcion: 'Torta de chocolate', cantidad: 2, precio: 18, iva: '4' }, { codigo: 'PAN-01', descripcion: 'Pan de yuca (docena)', cantidad: 5, precio: 3.6, iva: '0' }],
    formaPago: '20'
  });
  await pedir('POST', '/facturas', { cliente: { tipoId: '07' }, items: [{ codigo: 'CAF-01', descripcion: 'Café pasado', cantidad: 3, precio: 1.5, iva: '4' }], formaPago: '01' });
  console.log(`\nDemo lista en http://localhost:${PORT}\nUsuario: ${USUARIO}   Contraseña: ${CLAVE}\nEl SRI es simulado: ningún comprobante es real. Cierra con Ctrl + C.\n`);
})().catch(e => { console.error(e); process.exit(1); });

process.on('exit', () => fs.rmSync(datos, { recursive: true, force: true }));
for (const s of ['SIGINT', 'SIGTERM']) process.on(s, () => process.exit(0));
