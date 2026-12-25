# API de DeLey

Sirve para que otro sistema (tienda en línea, punto de venta, script) facture sin usar la pantalla.

- **Dirección base:** `https://tu-servidor/api/v1`
- **Autenticación:** cabecera `Authorization: Bearer fct_…`. Las llaves se crean en Configuración → Perfiles → Integraciones y se muestran una sola vez.
- **Alcance:** cada llave emite y consulta solo a nombre de su negocio.
- **Errores:** `{ "error": "mensaje" }` con estado 400 (dato incorrecto), 401 (llave no válida) o 404 (no existe).

Usa la llave únicamente desde un servidor. Si la pones en una página web o en una app, cualquiera podrá facturar a tu nombre.

## Emitir una factura

`POST /facturas`

```json
{
  "referencia": "pedido-1042",
  "cliente": {
    "tipoId": "05",
    "identificacion": "1710034065",
    "razonSocial": "Ana Ejemplo",
    "email": "ana@ejemplo.com",
    "telefono": "0990000000",
    "direccion": "Quito"
  },
  "items": [
    { "codigo": "CAF-01", "descripcion": "Café en grano 500 g", "cantidad": 2, "precio": 8.50, "descuento": 0, "iva": "4" }
  ],
  "formaPago": "20",
  "observaciones": "Entrega a domicilio"
}
```

| Campo | Obligatorio | Detalle |
|---|---|---|
| `referencia` | Recomendado | Identificador de la venta en tu sistema, hasta 100 caracteres. Evita duplicados |
| `cliente.tipoId` | Sí | `04` RUC, `05` cédula, `06` pasaporte, `07` consumidor final, `08` identificación del exterior |
| `cliente.identificacion`, `cliente.razonSocial` | Sí, salvo consumidor final | Se validan antes de emitir |
| `cliente.email` | No | Ahí llegan el PDF y el XML. Separa varios con coma |
| `items[].descripcion`, `cantidad`, `precio` | Sí | `precio` es unitario y **sin IVA** |
| `items[].descuento` | No | Valor en dólares de toda la línea, no porcentaje |
| `items[].iva` | No | **Código** del SRI, no porcentaje: `4` = 15 %, `0` = 0 %, `5` = 5 %, `8` = 8 %, `6` = no objeto, `7` = exento. Por defecto `4` |
| `items[].codigo`, `detalle` | No | |
| `formaPago` | No | `01` efectivo (por defecto), `20` transferencia, `19` tarjeta de crédito, `16` tarjeta de débito, `15`, `17`, `18`, `21` |
| `plazo` | No | Días de crédito |
| `observaciones`, `infoAdicional` | No | `infoAdicional` es una lista de `{ "nombre", "valor" }` |

A consumidor final se puede facturar hasta USD 50.

### Respuesta

`201` si se emitió, o `200` si esa `referencia` ya existía.

```json
{
  "id": "mk2f…",
  "referencia": "pedido-1042",
  "tipo": "factura",
  "numero": "001-001-000000123",
  "claveAcceso": "…49 dígitos…",
  "estado": "AUTORIZADO",
  "ambiente": "produccion",
  "subtotal": 17,
  "iva": 2.55,
  "total": 19.55,
  "correoEnviado": true,
  "mensajes": [],
  "ultimoError": null,
  "pdf": "/api/v1/comprobantes/mk2f…/pdf",
  "xml": "/api/v1/comprobantes/mk2f…/xml"
}
```

**Un `201` no significa que el SRI autorizó.** Revisa siempre `estado`:

| Estado | Qué significa | Qué hacer |
|---|---|---|
| `AUTORIZADO` | Tiene validez tributaria | Nada más |
| `FIRMADO`, `RECIBIDA`, `EN PROCESO` | El SRI aún no responde | DeLey reintenta solo. Consulta más tarde |
| `DEVUELTA`, `NO AUTORIZADO` | El SRI la rechazó; el motivo está en `mensajes` | Corrige la causa y reintenta desde la pantalla. Si el dato incorrecto venía en el pedido, emite otra con una `referencia` nueva |

La respuesta suele tardar unos segundos, y puede pasar del minuto si el SRI está lento. Usa un tiempo de espera de al menos 2 minutos. Si se corta la conexión, repite la misma petición con la misma `referencia`.

## Emitir una nota de crédito

`POST /notas-credito`

```json
{ "referencia": "devolucion-88", "facturaId": "mk2f…", "motivo": "Devolución de mercadería" }
```

Sin `items` se acredita la factura completa. Para una devolución parcial, indica la posición de cada línea, desde 0:

```json
{ "facturaId": "mk2f…", "motivo": "Devolución parcial", "items": [{ "indice": 0, "cantidad": 1 }] }
```

## Consultar

| Ruta | Devuelve |
|---|---|
| `GET /estado` | Negocio, ambiente y si está listo para facturar |
| `GET /comprobantes?referencia=pedido-1042` | Comprobantes con esa referencia |
| `GET /comprobantes?estado=DEVUELTA&limite=50` | Los más recientes, hasta 200 |
| `GET /comprobantes/{id}` | Un comprobante |
| `GET /comprobantes/{id}/pdf` | El RIDE en PDF |
| `GET /comprobantes/{id}/xml` | El XML, ya autorizado si corresponde |

## Ejemplo en JavaScript

```js
const r = await fetch('https://facturas.tunegocio.ec/api/v1/facturas', {
  method: 'POST',
  headers: { Authorization: `Bearer ${process.env.DELEY_LLAVE}`, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    referencia: `pedido-${pedido.id}`,
    cliente: { tipoId: '07' },
    items: pedido.lineas.map(l => ({ descripcion: l.nombre, cantidad: l.cantidad, precio: l.precioSinIva, iva: '4' })),
    formaPago: '19'
  })
});
const factura = await r.json();
if (!r.ok) throw new Error(factura.error);
```
