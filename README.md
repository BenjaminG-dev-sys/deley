<p align="center"><img src="public/img/logo.svg" width="88" alt=""></p>
<h1 align="center">DeLey</h1>
<p align="center">Facturador electrónico para el SRI de Ecuador. Open source, en tu propio servidor y con la marca de tu negocio.</p>
<p align="center">
  <a href="https://github.com/BenjaminG-dev-sys/deley/actions/workflows/pruebas.yml"><img src="https://github.com/BenjaminG-dev-sys/deley/actions/workflows/pruebas.yml/badge.svg?branch=main" alt="Estado de las pruebas"></a>
  <a href="LICENSE"><img src="https://img.shields.io/badge/licencia-MIT-0B5D4B" alt="Licencia MIT"></a>
  <a href="CONTRIBUTING.md"><img src="https://img.shields.io/badge/colaboraciones-bienvenidas-F4C430" alt="Colaboraciones bienvenidas"></a>
</p>
<p align="center">
  <a href="https://deley.integroecuador.dev"><b>Probar la demo</b></a> ·
  <a href="docs/INSTALACION.md">Instalación</a> ·
  <a href="docs/API.md">API</a> ·
  <a href="docs/HOJA-DE-RUTA.md">Hoja de ruta</a> ·
  <a href="CONTRIBUTING.md">Colaborar</a>
</p>

[![Panel de DeLey con la marca de una panadería ficticia](docs/img/panel.jpg)](https://deley.integroecuador.dev)

DeLey hace con las facturas electrónicas lo que antes hacías a mano en el talonario: arma el XML, lo firma, lo envía al SRI y le manda el PDF a tu cliente. No tiene mensualidad ni límite de facturas.

## Qué incluye

- **Facturas y notas de crédito** electrónicas, firmadas con tu archivo `.p12` y autorizadas por el SRI (esquema offline).
- **Tu marca:** nombre, logo y colores en la app, en el PDF (RIDE) y en el correo. La marca de DeLey nunca sale en tus facturas.
- **API para facturar de forma automática** desde tu tienda en línea, punto de venta o script.
- **Correo automático** al cliente con el PDF y el XML, desde tu propio buzón.
- **Reintentos:** si el SRI no responde, el comprobante queda pendiente y se vuelve a intentar cada 2 minutos hasta por 72 horas.
- **Varios negocios** en una instalación, cada uno con su RUC, firma, numeración y usuarios.
- **Guía de inicio:** seis pasos que te llevan desde tu logo hasta la primera factura real.
- Clientes, productos, panel de ventas e historial.

## Capturas

<table>
  <tr>
    <td width="50%" valign="top"><img src="docs/img/nueva-factura.jpg" alt="Formulario de una factura con el cliente, el detalle y el total calculado"><br><b>Emite una factura.</b> El total y el IVA se calculan mientras escribes.</td>
    <td width="50%" valign="top"><img src="docs/img/marca.jpg" alt="Configuración del nombre y los colores del negocio, con la vista previa del PDF al lado"><br><b>Ponle tu marca.</b> Cambia los colores y el logo, y mira el PDF al lado.</td>
  </tr>
  <tr>
    <td width="50%" valign="top"><img src="docs/img/factura-pdf.jpg" alt="PDF de una factura con los colores del negocio, el código de barras y la clave de acceso"><br><b>Lo que recibe tu cliente.</b> El PDF (RIDE) sale con tu marca, no con la de DeLey.</td>
    <td width="50%" valign="top"><img src="docs/img/telefono.webp" alt="DeLey en un teléfono: una factura nueva y la lista de comprobantes"><br><b>También desde el teléfono.</b> Las mismas pantallas, adaptadas.</td>
  </tr>
</table>

El negocio, el cliente y las facturas de las capturas son ficticios.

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

### Configúralo paso a paso

Al crear tu usuario se abre la guía de inicio. Puedes dejarla a medias y seguir después desde el panel.

![Guía de inicio de DeLey en el paso de los datos del RUC](docs/img/guia.jpg)

1. **Tu marca:** nombre, color y logo.
2. **Datos del RUC:** razón social, dirección y serie, tal como constan en el SRI.
3. **Firma electrónica:** tu archivo `.p12` y su contraseña.
4. **Correo de salida** (opcional): el buzón desde el que escribirás a tus clientes. Se prueba antes de guardarlo.
5. **Factura de prueba:** se emite con un clic en el ambiente de pruebas del SRI. Primero habilítate en pruebas en SRI en línea.
6. **Producción:** cuando el SRI te habilite, indica desde qué número sigues y empieza a facturar.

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

## Tecnologías

| Tecnología | Para qué se usa |
|---|---|
| <img src="https://img.shields.io/badge/Node.js%2022%2B-417E38?style=flat-square&logo=nodedotjs&logoColor=white" alt="Node.js 22+"> | El servidor. No hay nada que compilar. |
| <img src="https://img.shields.io/badge/Express%205-222222?style=flat-square&logo=express&logoColor=white" alt="Express 5"> | Las rutas de la app y de la API. |
| <img src="https://img.shields.io/badge/HTML5-C63D17?style=flat-square&logo=html5&logoColor=white" alt="HTML5"> <img src="https://img.shields.io/badge/CSS-663399?style=flat-square&logo=css&logoColor=white" alt="CSS"> <img src="https://img.shields.io/badge/JavaScript-F7DF1E?style=flat-square&logo=javascript&logoColor=black" alt="JavaScript"> | La interfaz, sin framework. |
| <img src="https://img.shields.io/badge/Docker-1D63ED?style=flat-square&logo=docker&logoColor=white" alt="Docker"> | Instalarlo con un comando. Es opcional. |
| <img src="https://img.shields.io/badge/Caddy-1F7A3D?style=flat-square&logo=caddy&logoColor=white" alt="Caddy"> | HTTPS automático con tu dominio. Es opcional. |
| <img src="https://img.shields.io/badge/GitHub%20Actions-1F6FEB?style=flat-square&logo=githubactions&logoColor=white" alt="GitHub Actions"> | Las pruebas de cada cambio y la publicación de versiones. |

La firma usa [ec-sri-invoice-signer](https://github.com/bryancalisto/ec-sri-invoice-signer) y [node-forge](https://github.com/digitalbazaar/forge); el PDF, [PDFKit](https://pdfkit.org) y [bwip-js](https://github.com/metafloor/bwip-js); el correo, [Nodemailer](https://nodemailer.com), y las respuestas del SRI se leen con [fast-xml-parser](https://github.com/NaturalIntelligence/fast-xml-parser). Los datos se guardan en archivos dentro de `data/`, así que no necesitas una base de datos aparte.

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
