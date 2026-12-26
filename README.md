<p align="center"><img src="public/img/logo.svg" width="88" alt=""></p>
<h1 align="center">DeLey</h1>
<p align="center">Facturador electrónico para el SRI de Ecuador. Open source, en tu propio servidor y con la marca de tu negocio.</p>
<p align="center"><a href="https://deley.integroecuador.dev"><b>Probar la demo en línea</b></a></p>

[![Panel de DeLey con la marca de una panadería ficticia](docs/img/panel.jpg)](https://deley.integroecuador.dev)

DeLey hace con las facturas electrónicas lo que antes hacías a mano en el talonario: arma el XML, lo firma, lo envía al SRI y le manda el PDF a tu cliente. No tiene mensualidad ni límite de facturas.

## Qué incluye

- **Facturas y notas de crédito** electrónicas, firmadas con tu archivo `.p12` y autorizadas por el SRI (esquema offline).
- **Tu marca:** nombre, logo y colores en la app, en el PDF (RIDE) y en el correo. La marca de DeLey nunca sale en tus facturas.
- **API para facturar de forma automática** desde tu tienda en línea, punto de venta o script.
- **Correo automático** al cliente con el PDF y el XML, desde tu propio buzón.
- **Reintentos:** si el SRI no responde, el comprobante queda pendiente y se vuelve a intentar cada 2 minutos hasta por 72 horas.
- **Varios negocios** en una instalación, cada uno con su RUC, firma, numeración y usuarios.
- Clientes, productos, panel de ventas e historial.

## Pruébalo ahora

Abre **[deley.integroecuador.dev](https://deley.integroecuador.dev)**. Entras directo, sin instalar nada ni crear una cuenta.

1. En **Nueva factura**, toca **Consumidor final**, agrega un producto y emítela.
2. Abre el PDF y descarga el XML firmado.
3. En **Configuración → Perfiles**, cambia el logo y los colores, y mira cómo queda la factura.

El negocio es ficticio y el SRI es simulado: nada de lo que emitas tiene validez tributaria. Lo que escribas se queda en tu navegador y puedes borrarlo con **Reiniciar demo**. La demo no envía correos ni acepta firmas `.p12`, y su API no recibe pedidos desde otros sistemas; para eso, úsala en tu equipo.

### En tu equipo

Necesitas [Node.js](https://nodejs.org) 22 o superior. Descarga el código y ejecuta:

```bash
npm install
npm run demo
```

Abre http://localhost:3000 y entra con `demo` / `demo-deley`. Usa el mismo negocio ficticio y el SRI simulado, sin RUC ni firma. Los datos se borran al cerrarla.

## Instálalo para tu negocio

**Con Docker:**

```bash
docker compose up -d
```

**En Windows:** instala Node.js y haz doble clic en `iniciar.bat`.

**En Linux o macOS:**

```bash
npm ci --omit=dev
npm start
```

Abre http://localhost:3000, escribe el nombre y el color de tu negocio y crea tu usuario. Para dejarlo en internet con HTTPS y respaldos, sigue la [guía de instalación](docs/INSTALACION.md).

### Antes de tu primera factura

1. **Identidad y logo:** sube tu logo y mira el PDF al instante.
2. **Datos del emisor:** RUC, razón social y dirección, tal como constan en el SRI.
3. **Firma electrónica:** tu archivo `.p12` y su contraseña.
4. **Correo de salida:** el buzón desde el que escribirás a tus clientes.
5. **Pruebas:** emite en el ambiente de pruebas hasta que todo salga AUTORIZADO.
6. **Producción:** habilítate en SRI en línea y cambia el ambiente.

## Factura desde tu sistema

Crea una llave en **Configuración → Perfiles → Integraciones** y envía la venta:

```bash
curl -X POST http://localhost:3000/api/v1/facturas \
  -H "Authorization: Bearer fct_TU_LLAVE" \
  -H "Content-Type: application/json" \
  -d '{
    "referencia": "pedido-1042",
    "cliente": { "tipoId": "05", "identificacion": "1710034065", "razonSocial": "Ana Ejemplo", "email": "ana@ejemplo.com" },
    "items": [{ "codigo": "CAF-01", "descripcion": "Café en grano 500 g", "cantidad": 2, "precio": 8.50, "iva": "4" }],
    "formaPago": "20"
  }'
```

Si repites la misma `referencia`, recibes la factura que ya existe en lugar de una duplicada. Todos los campos están en la [documentación de la API](docs/API.md). Para sumarlo a tu proyecto, mira [cómo integrarlo](docs/INTEGRAR.md) y los [ejemplos](ejemplos) en JavaScript y Python.

## Qué no hace todavía

- Retenciones, guías de remisión, liquidaciones de compra ni notas de débito.
- ICE, propina o varias formas de pago en una misma factura.
- Anular comprobantes: eso se hace en SRI en línea.

El orden de lo que viene está en la [hoja de ruta](docs/HOJA-DE-RUTA.md).

## Lo mantenemos entre todos

DeLey no tiene una empresa detrás: mejora cuando alguien que lo usa cuenta qué falló o envía un arreglo. No hace falta programar.

- **Tienes un problema o una idea:** abre un issue. Nunca pegues datos de una factura real.
- **Quieres colaborar:** empieza por la [guía para colaborar](CONTRIBUTING.md).
- **Quieres saber quién decide:** está en [cómo se mantiene](GOVERNANCE.md).
- **Participas en el repositorio:** valen las [normas de la comunidad](CODE_OF_CONDUCT.md).

## Tu responsabilidad

Tú eres el emisor ante el SRI. Revisa las tarifas y los datos con tu contador, y **respalda la carpeta `data/`**: contiene tus facturas, tu firma y su contraseña. Lee [SECURITY.md](SECURITY.md) antes de publicarlo en internet.

DeLey es un proyecto independiente, sin relación con el Servicio de Rentas Internas.

## Licencia

[MIT](LICENSE). Úsalo, modifícalo y compártelo, también en proyectos comerciales. Nació como respuesta al problema [Facturador al SRI, open source y autohosteable](https://soluciones.redplanettribe.org/problemas/11-facturador-al-sri-open-source-y-auto-hosteable) de Red Planet Tribe.
