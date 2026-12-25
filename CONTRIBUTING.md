# Cómo colaborar

Este facturador es de quienes lo usan. Sirve tanto un cambio de código como un reporte claro o una corrección en la documentación. Al participar aceptas las [normas de la comunidad](CODE_OF_CONDUCT.md).

## Sin programar

- **Reporta un error** con los pasos para repetirlo en la demo.
- **Cuenta cómo te fue** instalándolo o con tu entidad de firma.
- **Corrige un texto** con el botón del lápiz en GitHub.
- **Revisa lo tributario** si eres contador: un código o una tarifa mal puesta afecta a todos.

Si buscas por dónde empezar, mira la [hoja de ruta](docs/HOJA-DE-RUTA.md#buenos-para-empezar).

## Enviar un cambio

1. Si es grande, abre primero un issue. Así no trabajas en algo que ya hace otra persona o que no encaja.
2. Haz un fork y crea una rama: `git switch -c corrige-iva-exento`.
3. Un pull request, un tema. Es más fácil de revisar y de aceptar.
4. Escribe el commit diciendo qué cambia para quien usa DeLey: "Corrige el redondeo del IVA en líneas con descuento".
5. Si lo nota quien usa DeLey, agrega una línea en `CHANGELOG.md`, en "Sin publicar".

Tu aporte se publica con la misma [licencia MIT](LICENSE) del proyecto. Si usaste una herramienta de inteligencia artificial, revisa el resultado como si fuera tuyo: tienes que poder explicarlo.

## Preparar el proyecto

```bash
npm install
npm run demo   # negocio ficticio y SRI simulado, sin internet ni RUC real
npm test
```

## Antes de abrir un pull request

- `npm test` pasa. Si corriges un error, agrega una prueba que falle sin tu cambio.
- Si tocas `src/xml.js`, `src/firma.js` o `src/sri.js`, prueba también contra el ambiente de pruebas del SRI (`celcer.sri.gob.ec`) y cuéntalo en el pull request. El SRI simulado no valida firmas ni XSD.
- Si el cambio responde a una norma, enlaza la ficha técnica o la resolución del SRI.
- No incluyas datos reales: ni RUC, ni clientes, ni XML autorizados, ni archivos `.p12`.

## Convenciones

- El código, los comentarios y los textos van en español, porque el dominio es tributario ecuatoriano.
- JavaScript sin compilación ni framework. Piensa dos veces antes de agregar una dependencia.
- La identidad de DeLey vive solo en `src/marca.js` y `public/img/`. Nunca debe aparecer en una factura o en un correo al cliente: ahí manda la marca del negocio.

## Dónde está cada cosa

| Archivo | Qué hace |
|---|---|
| `server.js` | Servidor web, sesiones, roles y rutas de la interfaz |
| `src/api.js`, `src/llaves.js` | API para otros sistemas y sus llaves |
| `src/emision.js` | Flujo completo: numerar, firmar, enviar, autorizar, reintentar |
| `src/xml.js` | XML de factura y nota de crédito, clave de acceso |
| `src/firma.js`, `src/sri.js` | Firma XAdES-BES y web services del SRI |
| `src/ride.js`, `src/correo.js` | PDF (RIDE) y correo con la marca del negocio |
| `src/perfiles.js`, `src/marca.js` | Marca de cada negocio y cálculo de colores legibles |
| `src/calculos.js`, `src/catalogos.js` | Totales, tarifas de IVA y códigos del SRI |
| `src/db.js` | Base de datos en un archivo JSON |
| `public/` | Interfaz web |
| `scripts/` | Demo y SRI simulado |
| `ejemplos/` | Clientes de la API para copiar |
| `docs/` | Instalación, integración, API, hoja de ruta y [guía para quien mantiene](docs/MANTENER.md) |

Los errores de un formulario se lanzan con `errorCampo('campo', 'mensaje')`: la pantalla los muestra junto a ese campo.
