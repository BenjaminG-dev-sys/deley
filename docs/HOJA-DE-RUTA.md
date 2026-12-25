# Hoja de ruta

Lo que falta, sin fechas: lo mantienen voluntarios. El orden sale de cuánta gente lo pide, así que comenta en el issue correspondiente o abre uno.

## Comprobantes que faltan

La librería de firma ya soporta la nota de débito, la guía de remisión y el comprobante de retención. Falta el XML, el PDF y la pantalla de cada uno.

- Comprobante de retención (07)
- Guía de remisión (06)
- Nota de débito (05)
- Liquidación de compra (03): además hay que resolver su firma
- Varias formas de pago, propina e ICE en una factura

## Para quien lo integra

- Aviso (webhook) a tu sistema cuando el SRI autoriza o rechaza, sin tener que consultar
- Ejemplo en PHP y complemento para WooCommerce

## Para quien lo hospeda

- Cifrar en disco la contraseña de la firma y la del correo
- Respaldo automático y cifrado
- Aviso cuando la firma está por vencer, también por correo

## Buenos para empezar

No hace falta conocer todo el proyecto:

- Contar en un issue cómo te fue con una entidad de firma concreta (Banco Central, Security Data, Uanataca y otras), sin subir tu archivo
- Completar la tabla de errores del SRI en la [guía de instalación](INSTALACION.md#problemas-frecuentes)
- Agregar tu proveedor de correo a la lista `PRESETS_SMTP` de `public/app.js`
- Probar la app con un lector de pantalla y contar qué no se entiende
- Avisar antes de salir de una sección de Configuración con cambios sin guardar

## Qué no va a ser

Un sistema contable, un inventario ni una tienda en línea. DeLey factura bien y se conecta con lo demás.
