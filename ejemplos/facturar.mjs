// Factura una venta con DeLey desde Node.js 22 o superior, sin dependencias.
//   DELEY_URL=http://localhost:3000/api/v1 DELEY_LLAVE=fct_… node ejemplos/facturar.mjs
const URL_DELEY = process.env.DELEY_URL || 'http://localhost:3000/api/v1';
const LLAVE = process.env.DELEY_LLAVE;

const esperar = ms => new Promise(r => setTimeout(r, ms));

// Reintentar es seguro porque la venta lleva "referencia": DeLey devuelve la misma factura.
export async function facturar(venta, intentos = 3) {
  for (let i = 1; ; i++) {
    let r;
    try {
      r = await fetch(`${URL_DELEY}/facturas`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${LLAVE}`, 'Content-Type': 'application/json' },
        body: JSON.stringify(venta),
        signal: AbortSignal.timeout(120_000) // el SRI puede tardar más de un minuto
      });
    } catch (e) {
      if (i >= intentos) throw e;
      await esperar(i * 5000);
      continue;
    }
    const datos = await r.json();
    if (!r.ok) throw new Error(datos.error); // dato incorrecto: repetir no lo arregla
    return datos;
  }
}

const factura = await facturar({
  referencia: 'pedido-1042', // el número de la venta en tu sistema
  cliente: { tipoId: '05', identificacion: '1710034065', razonSocial: 'Ana Ejemplo', email: 'ana@ejemplo.com' },
  items: [{ codigo: 'CAF-01', descripcion: 'Café en grano 500 g', cantidad: 2, precio: 8.5, iva: '4' }],
  formaPago: '20'
});

console.log(`${factura.numero}: ${factura.estado}, total $${factura.total.toFixed(2)}`);
if (factura.estado === 'DEVUELTA' || factura.estado === 'NO AUTORIZADO') console.log('El SRI la rechazó:', factura.mensajes);
else if (factura.estado !== 'AUTORIZADO') console.log('El SRI aún no responde. DeLey reintenta solo; consulta más tarde.');
